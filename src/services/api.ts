import axios, { AxiosInstance, AxiosRequestConfig } from "axios";
import { getSafeApplicationPath } from "@/utils/safeDestination";
import {
  correlationIdForError,
  extractCorrelationId,
  generateCorrelationId,
  logger,
  setCorrelationIdHeader,
} from "../utils/logger";
import {
  RegisterRequest,
  LoginRequest,
  RegisterResponse,
  LoginResponse,
  User,
  Contact,
  CreateContactRequest,
  UpdateContactRequest,
  SendPaymentRequest,
  BalanceResponse,
  AgentQueryRequest,
  AgentQueryResponse,
  ApiResponse,
  SignInActivityPage,
  ChatHistoryPage,
  ChatHistoryQuery,
  PromptVersionRecord,
  LiquidityStats,
  LiquidityRequest,
  StellarTransaction,
  AuditLogEntry,
  AuditLogsQueryParams,
  AuditLogsResponse,
  AuditLogStats,
  MfaStatusData,
  MfaEnrollmentData,
  MfaVerifyRequest,
  MfaVerifyData,
  PaymentSubmissionResult,
  PaymentStatusResult,
} from "@/types";
import agentService, {
  classifyAgentError,
  isStateChangingQuery,
  agentErrorMessage,
  type AgentStreamOptions,
} from "./agentService";
import type { AgentStatus } from "@/types/agent";
import { parseAgentEnvelope, protocolErrorResult } from "./agentEnvelope";
import { tokenRefreshService } from "./tokenRefreshService";
import type { MissedEventsPage } from "./socketManager";
import { clearUserScopedStorage } from "./storageInventory";
import { buildLoginUrl, getCurrentPath } from "@/utils/authRedirect";
import {
  isRetryableError,
  computeBackoffMs,
  sleep,
  incrementRetryCount,
  retryLabel,
} from "@/utils/retryUtils";
import { horizonFetch } from "@/utils/horizonFetch";
import { buildPaymentIdempotencyKey } from "@/utils/paymentIdempotency";

import {
  PaymentOutcomeUnknownError,
  isPaymentOutcomeUnknown,
} from "@/utils/paymentOutcome";
import type { NotificationPreferences } from "@/types/notificationPreferences";
import {
  apiResponseSchema,
  autoFundingStatsResponseSchema,
  balanceResponseSchema,
  contactDeleteResponseSchema,
  contactResponseEnvelopeSchema,
  contactsResponseSchema,
  fundedAccountBalanceResponseSchema,
  loginResponseSchema,
  parseBackendResponse,
  reauthenticationResponseSchema,
  registerResponseSchema,
  refreshTokenResponseSchema,
  transactionPageResponseSchema,
  userResponseSchema,
} from "@/utils/validation";

/**
 * Local trustline types keep this service independent of whether the
 * application-wide @/types barrel exports these types.
 */
export interface Trustline {
  assetCode: string;
  assetIssuer: string;
  balance: string;
  limit: string;
  assetType?: string;
  buyingLiabilities?: string;
  sellingLiabilities?: string;
}

export interface AddTrustlineRequest {
  assetCode: string;
  assetIssuer: string;
  limit?: string;
}

const FRIENDTEST_URL = "https://friendbot.stellar.org";

// ─── Account data export helpers (#511, #512) ────────────────────────────────

export const EXPORT_FALLBACK_FILENAME = "chenpilot-account-export.json";
export const EXPORT_FALLBACK_MIME_TYPE = "application/octet-stream";

export interface ExportProgress {
  loaded: number;
  total?: number;
  /** 0–100 when the response advertises a total size; undefined otherwise. */
  percent?: number;
}

export interface ExportUserDataOptions {
  onProgress?: (progress: ExportProgress) => void;
  signal?: AbortSignal;
}

export interface UserDataExportResult {
  blob: Blob;
  fileName: string;
  mimeType: string;
}

/**
 * Reduce a candidate file name to a safe single path segment. Returns null when
 * nothing usable remains — callers must then use EXPORT_FALLBACK_FILENAME.
 */
function sanitizeExportFilename(candidate: string): string | null {
  const cleaned = candidate
    // Path separators and traversal are never allowed in a download name.
    .replace(/[\\/]/g, "")
    // Control characters, quotes and other header-hostile bytes.
    .replace(/[\x00-\x1f\x7f"'`<>|?*]/g, "")
    .trim();
  if (!cleaned || cleaned === "." || cleaned === "..") return null;
  return cleaned.slice(0, 200);
}

/**
 * Extract a safe file name from a Content-Disposition header (#512).
 * Supports `filename="..."` and RFC 5987 `filename*=UTF-8''...` forms.
 * Malformed headers and unsafe names yield null (caller uses the fallback).
 */
export function parseContentDispositionFilename(
  header: string | null | undefined,
): string | null {
  if (!header || typeof header !== "string") return null;

  // RFC 5987 encoded form takes precedence when present.
  const extended = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/i.exec(header);
  if (extended) {
    try {
      return sanitizeExportFilename(decodeURIComponent(extended[1].trim()));
    } catch {
      return null;
    }
  }

  const quoted = /filename\s*=\s*"((?:[^"\\]|\\.)*)"/i.exec(header);
  if (quoted) {
    return sanitizeExportFilename(quoted[1].replace(/\\(.)/g, "$1"));
  }

  const bare = /filename\s*=\s*([^;]+)/i.exec(header);
  if (bare) {
    return sanitizeExportFilename(bare[1]);
  }

  return null;
}

/**
 * Normalise a Content-Type header into a bare MIME type, falling back to a
 * generic binary type when the header is missing or malformed (#512).
 */
export function parseExportMimeType(header: string | null | undefined): string {
  const value = (header ?? "").split(";")[0].trim();
  return /^[\w.+-]+\/[\w.+-]+$/.test(value)
    ? value
    : EXPORT_FALLBACK_MIME_TYPE;
}

/**
 * Narrowly-scoped single-flight guard for keyed asynchronous work.
 *
 * While a key is in flight, additional calls for the same key reuse the pending
 * promise instead of issuing a duplicate request. The entry is released on both
 * success and failure, so a failed attempt never blocks a later retry.
 *
 * The guard deliberately lives outside React state: two clicks dispatched in
 * the same tick must be deduplicated even though no re-render has happened yet,
 * and `finally`-style cleanup cannot be skipped by an unmount.
 */
export class SingleFlight {
  private inFlight = new Map<string, Promise<unknown>>();

  isInFlight(key: string): boolean {
    return this.inFlight.has(key);
  }

  run<T>(key: string, task: () => Promise<T>): Promise<T> {
    const pending = this.inFlight.get(key) as Promise<T> | undefined;
    if (pending) {
      return pending;
    }

    const promise = Promise.resolve().then(task);
    this.inFlight.set(key, promise);
    const release = () => {
      if (this.inFlight.get(key) === promise) {
        this.inFlight.delete(key);
      }
    };
    promise.then(release, release);

    return promise;
  }
}

export const singleFlight = new SingleFlight();

export interface FundingResult {
  success: boolean;
  message: string;
  txHash?: string;
}

export const requestAccountFunding = async (
  publicKey: string,
  requiredAmount: number,
  currentBalance: number,
  isTestnet: boolean,
): Promise<FundingResult> => {
  if (currentBalance >= requiredAmount) {
    return {
      success: true,
      message: `Account is already sufficiently funded (${currentBalance} XLM >= required ${requiredAmount} XLM).`,
    };
  }

  try {
    const response = await axios.post("/api/fund", {
      publicKey,
      requiredAmount,
    });

    return {
      success: true,
      message: "Account funded successfully via backend service.",
      txHash: response.data.txHash,
    };
  } catch (backendError: unknown) {
    if (isTestnet) {
      try {
        const friendbotResponse = await axios.get(
          `${FRIENDTEST_URL}/?addr=${encodeURIComponent(publicKey)}`,
        );

        return {
          success: true,
          message:
            "Account funded successfully via Stellar Testnet Friendbot fallback.",
          txHash: friendbotResponse.data.hash,
        };
      } catch {
        throw new Error(
          `Funding failed: Backend service unavailable and Friendbot fallback failed. Required: ${requiredAmount} XLM, Current: ${currentBalance} XLM.`,
        );
      }
    }

    const statusCode = axios.isAxiosError(backendError)
      ? backendError.response?.status
      : undefined;

    if (statusCode === 429) {
      throw new Error(
        `Funding rate limit exceeded. Required: ${requiredAmount} XLM. Please try again later.`,
      );
    }

    if (statusCode === 400) {
      throw new Error(
        `Invalid funding request. Required balance: ${requiredAmount} XLM, Current: ${currentBalance} XLM.`,
      );
    }

    throw new Error(
      `Failed to fund account. Required: ${requiredAmount} XLM, Current: ${currentBalance} XLM. Please check your network connection.`,
    );
  }
};

// Lazy store reference prevents a circular dependency between the store,
// authentication slice, and API service.

type MinimalStore = {
  dispatch: (action: { type: string; payload?: unknown }) => void;
};

let _store: MinimalStore | null = null;

interface PaymentRequestConfig extends AxiosRequestConfig {
  paymentOperation?: boolean;
}

/**
 * Main API service handling HTTP requests, authentication state,
 * error retries, background token refreshes, and domain-specific integrations.
 *
 * Internally decomposes operations across cohesive domain modules (auth, wallet,
 * chat, contacts, liquidity, audit) while retaining a single configured Axios client.
 */
export class ApiService {
  public api: AxiosInstance;
  public auth: AuthApi;
  public wallet: WalletApi;
  public chat: ChatApi;
  public contacts: ContactsApi;
  public liquidity: LiquidityApi;
  public audit: AuditApi;
  private client: ApiClient;

  constructor(client?: ApiClient) {
    this.client = client ?? new ApiClient();
    this.api = this.client.api;
    this.auth = new AuthApi(this.client);
    this.wallet = new WalletApi(this.client);
    this.chat = new ChatApi(this.client);
    this.contacts = new ContactsApi(this.client);
    this.liquidity = new LiquidityApi(this.client);
    this.audit = new AuditApi(this.client);
  }

  setStore(store: MinimalStore): void {
    this.client.setStore(store);
  }

  getStore(): MinimalStore | null {
    return this.client.getStore();
  }

  setToken(token: string): void {
    this.client.setToken(token);
  }

  clearToken(): void {
    this.client.clearToken();
  }

  loadTokenFromStorage(): void {
    this.client.loadTokenFromStorage();
  }

  async request<T>(config: AxiosRequestConfig): Promise<T> {
    return this.client.request<T>(config);
  }

  // Authentication endpoints

  async register(data: RegisterRequest): Promise<RegisterResponse> {
    if (!data || typeof data !== "object") {
      throw new Error("Invalid registration data");
    }

    if (!data.email || typeof data.email !== "string") {
      throw new Error("Email is required and must be a string");
    }

    if (!data.password || typeof data.password !== "string") {
      throw new Error("Password is required and must be a string");
    }

    if (data.name && typeof data.name !== "string") {
      throw new Error("Name must be a string if provided");
    }

    const response = await this.api.post<RegisterResponse>(
      "/auth/register",
      data,
    );

    const registrationData = parseBackendResponse(
      "POST /auth/register",
      registerResponseSchema,
      response.data,
    );

    if (registrationData.data.token) {
      this.setToken(registrationData.data.token);
    }

    return registrationData;
  }

  async reauthenticate(email: string, password: string): Promise<void> {
    const response = await axios.post<LoginResponse>(
      this.api.getUri({ url: "/auth/login" }),
      { email, password },
      { headers: { "Content-Type": "application/json" } },
    );

    parseBackendResponse(
      "POST /auth/login (reauthentication)",
      reauthenticationResponseSchema,
      response.data,
    );
  }

  async login(data: LoginRequest): Promise<LoginResponse> {
    if (!data || typeof data !== "object") {
      throw new Error("Invalid login data");
    }

    if (!data.email || typeof data.email !== "string") {
      throw new Error("Email is required and must be a string");
    }

    if (!data.password || typeof data.password !== "string") {
      throw new Error("Password is required and must be a string");
    }

    const response = await this.api.post<LoginResponse>(
      "/auth/login",
      data,
    );
    const loginData = parseBackendResponse(
      "POST /auth/login",
      loginResponseSchema,
      response.data,
    );

    if (loginData.data.token) {
      this.setToken(loginData.data.token);
    }

    return loginData;
  }

  async googleAuth(token: string): Promise<LoginResponse> {
    const response = await this.api.post<LoginResponse>(
      "/auth/google-auth",
      { token },
    );
    const loginData = parseBackendResponse(
      "POST /auth/google-auth",
      loginResponseSchema,
      response.data,
    );

    if (loginData.data.token) {
      this.setToken(loginData.data.token);
    }

    return loginData;
  }

  async verifyEmail(
    token: string,
  ): Promise<ApiResponse<{ message: string }>> {
    return this.auth.verifyEmail(token);
  }

  async resendVerification(
    email: string,
  ): Promise<ApiResponse<{ message: string }>> {
    return this.auth.resendVerification(email);
  }

  async forgotPassword(
    email: string,
  ): Promise<ApiResponse<{ message: string }>> {
    return this.auth.forgotPassword(email);
  }

  async resetPassword(
    token: string,
    password: string,
  ): Promise<ApiResponse<{ message: string }>> {
    return this.auth.resetPassword(token, password);
  }

  async revokeOtherSessions(): Promise<{ currentSessionRevoked: boolean }> {
    return this.auth.revokeOtherSessions();
  }

  async logout(): Promise<void> {
    return this.auth.logout();
  }

  async refreshToken(): Promise<{ token: string }> {
    const response = await axios.post<unknown>(
      `${this.api.defaults.baseURL}/auth/refresh`,
      {},
      {
        headers: { "Content-Type": "application/json" },
        withCredentials: true,
      },
    );

    const refreshed = parseBackendResponse(
      "POST /auth/refresh",
      refreshTokenResponseSchema,
      response.data,
    );
    this.setToken(refreshed.token);
    return refreshed;
  }

  async getMe(): Promise<ApiResponse<User>> {
    const response = await this.api.get<ApiResponse<User>>(
      "/auth/me",
    );

    return parseBackendResponse(
      "GET /auth/me",
      apiResponseSchema(userResponseSchema),
      response.data,
    );
  }

  async getProfile(): Promise<ApiResponse<User>> {
    const response = await this.api.get<ApiResponse<User>>(
      "/auth/profile",
    );

    return parseBackendResponse(
      "GET /auth/profile",
      apiResponseSchema(userResponseSchema),
      response.data,
    );
  }

  async updateProfile(
    data: Partial<User>,
  ): Promise<ApiResponse<User>> {
    const response = await this.api.put<ApiResponse<User>>(
      "/auth/profile",
      data,
    );

    return parseBackendResponse(
      "PUT /auth/profile",
      apiResponseSchema(userResponseSchema),
      response.data,
    );
  }

  async getSignInActivity(limit = 20): Promise<SignInActivityPage> {
    return this.auth.getSignInActivity(limit);
  }

  async revokeSession(sessionId: string): Promise<void> {
    return this.auth.revokeSession(sessionId);
  }

  async reportSignInEvent(eventId: string): Promise<void> {
    return this.auth.reportSignInEvent(eventId);
  }

  async stepUpReauthenticate(password: string): Promise<{ authenticatedAt: string; expiresAt: string }> {
    return this.auth.stepUpReauthenticate(password);
  }

  /**
   * Saved notification preferences for the current user (#301).
   * Proposed contract: `GET /users/me/notification-preferences` →
  * `{ "transactions": boolean, "chat": boolean, "securityEvents"?: { "newSignIns": boolean,
  * "passwordChanges": boolean, "mfaChanges": boolean, "sessionRevocations": boolean } }`.
  * Security controls are shown only when the server returns the optional object.
   *
   * @throws {AxiosError} 404/501 when the backend does not support preferences yet.
   */
  async getNotificationPreferences(): Promise<NotificationPreferences> {
    const response = await this.api.get<NotificationPreferences>("/users/me/notification-preferences");
    return response.data;
  }

  /**
   * Save notification preferences (#301). Proposed: `PUT /users/me/notification-preferences`
   * with the full object; responds with the saved object.
   */
  async updateNotificationPreferences(preferences: NotificationPreferences): Promise<NotificationPreferences> {
    const response = await this.api.put<NotificationPreferences>("/users/me/notification-preferences", preferences);
    return response.data;
  }

  /**
   * Translate a message on demand (#83).
   * Proposed contract: `POST /translate` `{ text, targetLanguage }` →
   * `{ translatedText, detectedLanguage? }`.
   *
   * @throws {AxiosError} When the request fails; 404/501 means translation is not supported.
   */
  async translateText(
    text: string,
    targetLanguage: string,
  ): Promise<{ translatedText: string; detectedLanguage?: string }> {
    const response = await this.api.post<{ translatedText: string; detectedLanguage?: string }>(
      "/translate",
      { text, targetLanguage },
    );
    return response.data;
  }

  async changePassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<ApiResponse<{ message: string }>> {
    return this.auth.changePassword(currentPassword, newPassword);
  }

  async exportUserData(): Promise<Blob> {
    return this.auth.exportUserData();
  }

  async getMfaStatus(): Promise<ApiResponse<MfaStatusData>> {
    return this.auth.getMfaStatus();
  }

  async initiateMfaEnrollment(): Promise<
    ApiResponse<MfaEnrollmentData>
  > {
    return this.auth.initiateMfaEnrollment();
  }

  async verifyMfaEnrollment(
    data: MfaVerifyRequest,
  ): Promise<ApiResponse<MfaVerifyData>> {
    return this.auth.verifyMfaEnrollment(data);
  }

  // Wallet and Starknet management

  async deployAccount(): Promise<
    ApiResponse<{
      transactionHash: string;
      contractAddress: string;
    }>
  > {
    return this.wallet.deployAccount();
  }

  async getBalance(): Promise<BalanceResponse> {
    const response = await this.api.get<BalanceResponse>(
      "/auth/starknet/balance",
    );

    return parseBackendResponse(
      "GET /auth/starknet/balance",
      balanceResponseSchema,
      response.data,
    );
  }

  async getAccountStatus(): Promise<
    ApiResponse<{
      isDeployed: boolean;
      isFunded: boolean;
      address: string;
      publicKey: string;
    }>
  > {
    return this.wallet.getAccountStatus();
  }

  async fundAccount(): Promise<
    ApiResponse<{ transactionHash: string; amount: string }>
  > {
    return this.wallet.fundAccount();
  }

  async getAutoFundingStats(): Promise<
    ApiResponse<{
      totalFunded: number;
      totalAccounts: number;
      averageAmount: string;
    }>
  > {
    const response = await this.api.get<unknown>(
      "/auth/funding/auto-funding-stats",
    );

    return parseBackendResponse(
      "GET /auth/funding/auto-funding-stats",
      autoFundingStatsResponseSchema,
      response.data,
    );
  }

  async getFundedAccountBalance(): Promise<
    ApiResponse<{ balance: string; hasBalance: boolean }>
  > {
    const response = await this.api.get<
      ApiResponse<{ balance: string; hasBalance: boolean }>
    >("/auth/funding/funded-account-balance");

    return parseBackendResponse(
      "GET /auth/funding/funded-account-balance",
      fundedAccountBalanceResponseSchema,
      response.data,
    );
  }

  async batchFund(
    amounts: string[],
  ): Promise<
    ApiResponse<{
      transactionHashes: string[];
      totalAmount: string;
    }>
  > {
    return this.wallet.batchFund(amounts);
  }

  async getAccountTransactions(
    userId: string,
    page = 1,
    limit = 10,
    signal?: AbortSignal,
  ): Promise<
    ApiResponse<{
      transactions: StellarTransaction[];
      total: number;
      page: number;
      limit: number;
    }>
  > {
    try {
      const requestConfig: AxiosRequestConfig = {
        params: { userId, page, limit },
      };
      if (signal) {
        requestConfig.signal = signal;
      }

      const response = await this.api.get<
        ApiResponse<{
          transactions: StellarTransaction[];
          total: number;
          page: number;
          limit: number;
        }>
      >("/account/transactions", requestConfig);

      return parseBackendResponse(
        "GET /account/transactions",
        transactionPageResponseSchema,
        response.data,
      );
    } catch (error: unknown) {
      // Try the alternative route used by older backend implementations
      // only when the primary route is not found.
      if (
        !axios.isAxiosError(error) ||
        error.response?.status !== 404
      ) {
        throw error;
      }

      const fallbackConfig: AxiosRequestConfig = {
        params: { page, limit },
      };
      if (signal) {
        fallbackConfig.signal = signal;
      }

      const response = await this.api.get<
        ApiResponse<{
          transactions: StellarTransaction[];
          total: number;
          page: number;
          limit: number;
        }>
      >(
        `/account/${encodeURIComponent(userId)}/transactions`,
        fallbackConfig,
      );

      return parseBackendResponse(
        "GET /account/{userId}/transactions",
        transactionPageResponseSchema,
        response.data,
      );
    }
  }

  async sendPayment(
    payment: SendPaymentRequest,
    idempotencyKey: string,
  ): Promise<PaymentSubmissionResult>;

  async sendPayment(
    payment: SendPaymentRequest,
  ): Promise<ApiResponse<{ paymentId: string; status: string }>>;

  async sendPayment(
    payment: SendPaymentRequest,
    suppliedIdempotencyKey?: string,
  ): Promise<
    | PaymentSubmissionResult
    | ApiResponse<{ paymentId: string; status: string }>
  > {
    if (suppliedIdempotencyKey) {
      return this.wallet.sendPayment(payment, suppliedIdempotencyKey);
    }
    return this.wallet.sendPayment(payment);
  }

  async getPaymentStatus(
    idempotencyKey: string,
  ): Promise<PaymentStatusResult> {
    return this.wallet.getPaymentStatus(idempotencyKey);
  }

  // Contact management

  async getContacts(signal?: AbortSignal): Promise<ApiResponse<Contact[]>> {
    try {
      const response = signal
        ? await this.api.get<ApiResponse<Contact[]>>("/contacts", { signal })
        : await this.api.get<ApiResponse<Contact[]>>("/contacts");

      return parseBackendResponse(
        "GET /contacts",
        contactsResponseSchema,
        response.data,
      );
    } catch (error: unknown) {
      if (
        axios.isAxiosError(error) &&
        error.response?.status === 404
      ) {
        return {
          success: true,
          data: [],
          message:
            "Contact management is available through the chat interface",
        };
      }

      throw error;
    }
  }

  async createContact(
    data: CreateContactRequest,
  ): Promise<ApiResponse<Contact>> {
    try {
      const response = await this.api.post<ApiResponse<Contact>>(
        "/contacts",
        data,
      );

      return parseBackendResponse(
        "POST /contacts",
        contactResponseEnvelopeSchema,
        response.data,
      );
    } catch (error: unknown) {
      if (
        axios.isAxiosError(error) &&
        error.response?.status === 404
      ) {
        return {
          success: false,
          status: 404,
          message:
            'Contact creation is available through the chat interface. Try: "Add John as a contact with address 0x123..."',
        };
      }

      throw error;
    }
  }

  async updateContact(
    id: string,
    data: UpdateContactRequest,
  ): Promise<ApiResponse<Contact>> {
    try {
      const response = await this.api.put<ApiResponse<Contact>>(
        `/contacts/${encodeURIComponent(id)}`,
        data,
      );

      return parseBackendResponse(
        "PUT /contacts/{id}",
        contactResponseEnvelopeSchema,
        response.data,
      );
    } catch (error: unknown) {
      if (
        axios.isAxiosError(error) &&
        error.response?.status === 404
      ) {
        return {
          success: false,
          status: 404,
          message:
            "Contact updates are available through the chat interface",
        };
      }

      throw error;
    }
  }

  async deleteContact(
    id: string,
  ): Promise<ApiResponse<{ message: string }>> {
    try {
      const response = await this.api.delete<
        ApiResponse<{ message: string }>
      >(`/contacts/${encodeURIComponent(id)}`);

      return parseBackendResponse(
        "DELETE /contacts/{id}",
        contactDeleteResponseSchema,
        response.data,
      );
    } catch (error: unknown) {
      if (
        axios.isAxiosError(error) &&
        error.response?.status === 404
      ) {
        return {
          success: false,
          status: 404,
          message:
            'Contact deletion is available through the chat interface. Try: "Remove John from my contacts"',
        };
      }

      throw error;
    }
  }

  // Payment endpoints

  /**
   * Submit a payment to the backend. The backend is expected to create and
   * broadcast the Stellar transaction and return the confirmed result.
   *
   * The client must NOT treat a successful response here as the only
   * authorisation gate — the backend enforces its own authorisation and
   * balance checks independently.
   *
   * @param data - Validated and sanitized `SendPaymentRequest` payload.
   * @returns Promise resolving to `ApiResponse` containing the transaction hash
   *          and the ledger-confirmed status of the payment.
   * @throws {AxiosError} Throws for network or server errors.
   *
   * @see docs/API_CONTRACT.md — "Payment Endpoint" section.
   */
  async sendPayment(
    data: SendPaymentRequest,
  ): Promise<ApiResponse<{ transactionHash: string; status: 'success' | 'failed' }>> {
    const response = await this.api.post<
      ApiResponse<{ transactionHash: string; status: 'success' | 'failed' }>
    >('/payments/send', data);
    return response.data;
  }

  // Agent query
  async queryAgent(
    data: AgentQueryRequest,
    options?: AgentStreamOptions,
  ): Promise<AgentQueryResponse> {
    return this.chat.queryAgent(data, options);
  }

  async getAgentStatus(): Promise<AgentStatus> {
    return this.chat.getAgentStatus();
  }

  async getAgentCapabilities() {
    return this.chat.getAgentCapabilities();
  }

  async checkAgentHealth() {
    return this.chat.checkAgentHealth();
  }

  async getAgentTools() {
    return this.chat.getAgentTools();
  }

  async executeAgentTool(
    toolName: string,
    params: Record<string, unknown>,
  ) {
    return this.chat.executeAgentTool(toolName, params);
  }

  async getAgentMemory(userId: string) {
    return this.chat.getAgentMemory(userId);
  }

  async clearAgentMemory(userId: string): Promise<void> {
    return this.chat.clearAgentMemory(userId);
  }

  async getChatHistory(query: ChatHistoryQuery = {}): Promise<ChatHistoryPage> {
    return this.chat.getChatHistory(query);
  }

  async getConversationStats(): Promise<
    ApiResponse<{
      totalConversations: number;
      totalMessages: number;
      activeConversations: number;
    }>
  > {
    return this.chat.getConversationStats();
  }

  async getPromptVersions(): Promise<
    | PromptVersionRecord[]
    | ApiResponse<PromptVersionRecord[]>
    | PromptVersionRecord
  > {
    return this.chat.getPromptVersions();
  }

  async activatePromptVersion(
    id: string,
  ): Promise<
    ApiResponse<PromptVersionRecord> | PromptVersionRecord
  > {
    return this.chat.activatePromptVersion(id);
  }

  // Contacts endpoints

  async getContacts(): Promise<ApiResponse<Contact[]>> {
    return this.contacts.getContacts();
  }

  async createContact(
    data: CreateContactRequest,
  ): Promise<ApiResponse<Contact>> {
    return this.contacts.createContact(data);
  }

  async updateContact(
    id: string,
    data: UpdateContactRequest,
  ): Promise<ApiResponse<Contact>> {
    return this.contacts.updateContact(id, data);
  }

  async deleteContact(
    id: string,
  ): Promise<ApiResponse<{ message: string }>> {
    return this.contacts.deleteContact(id);
  }

  // Liquidity endpoints

  async getLiquidityStats(
    request?: LiquidityRequest,
  ): Promise<ApiResponse<LiquidityStats>> {
    return this.liquidity.getLiquidityStats(request);
  }

  // Audit log endpoints

  /**
   * Fetch paginated audit logs (#317).
   *
   * Backend authorization contract:
   * Requires Bearer authentication. Caller must hold the `admin` role or
   * `admin:audit` permission claim.
   *
   * @throws {AxiosError} 401 if unauthenticated.
   * @throws {AxiosError} 403 if authenticated user lacks required admin role/permission.
   * @throws {AxiosError} 5xx / Network error on service failure.
   */
  async getAuditLogs(
    params: AuditLogsQueryParams = {},
  ): Promise<AuditLogsResponse> {
    return this.audit.getAuditLogs(params);
  }

  /**
   * Fetch single audit log entry by ID (#317).
   * Requires admin role or admin:audit permission claim.
   */
  async getAuditLogById(
    id: string,
  ): Promise<ApiResponse<AuditLogEntry>> {
    return this.audit.getAuditLogById(id);
  }

  /**
   * Fetch aggregated audit log metrics (#317).
   * Requires admin role or admin:audit permission claim.
   */
  async getAuditLogStats(): Promise<
    ApiResponse<AuditLogStats>
  > {
    return this.audit.getAuditLogStats();
  }

  /**
   * Export audit logs to CSV stream (#317).
   * Requires admin role or admin:audit permission claim.
   */
  async exportAuditLogs(
    params: AuditLogsQueryParams = {},
  ): Promise<Blob> {
    return this.audit.exportAuditLogs(params);
  }
}

// Singleton instances

export const apiService = new ApiService(apiClient);
export default apiService;

// Standalone trustline helpers

export const fetchAccountTrustlines = (
  publicKey: string,
): Promise<Trustline[]> =>
  apiService.fetchAccountTrustlines(publicKey);

export const addTrustline = (
  publicKey: string,
  data: AddTrustlineRequest,
): Promise<ApiResponse<Trustline> | unknown> =>
  apiService.addTrustline(publicKey, data);

export const removeTrustline = (
  publicKey: string,
  assetCode: string,
  assetIssuer: string,
): Promise<ApiResponse<void> | unknown> =>
  apiService.removeTrustline(publicKey, assetCode, assetIssuer);

export const getAccountTransactions = (
  userId: string,
  page = 1,
  limit = 10,
) => apiService.getAccountTransactions(userId, page, limit);
