/**
 * Per-conversation response-style preferences (#676).
 *
 * Choices are bounded (fixed option lists, no free text), apply to one conversation only, and
 * are reversible: picking "Default" for every option removes the preference entirely. They are
 * stored on this device and sent with each query as `responseStyle`; the backend treats them as
 * hints, so a reply may not always follow them.
 */
import type { ResponseStyleRequest } from "@/types/agent";

export const RESPONSE_STYLE_KEY = "chat_response_styles";

export const RESPONSE_LENGTH_OPTIONS = [
  { value: "default", label: "Default" },
  { value: "concise", label: "Concise" },
  { value: "detailed", label: "Detailed" },
] as const;

export const RESPONSE_FORMAT_OPTIONS = [
  { value: "default", label: "Default" },
  { value: "bullets", label: "Bullet points" },
  { value: "prose", label: "Paragraphs" },
] as const;

export type ResponseLength = (typeof RESPONSE_LENGTH_OPTIONS)[number]["value"];
export type ResponseFormat = (typeof RESPONSE_FORMAT_OPTIONS)[number]["value"];

export interface ResponseStyle {
  length: ResponseLength;
  format: ResponseFormat;
}

export const DEFAULT_RESPONSE_STYLE: ResponseStyle = { length: "default", format: "default" };

const LENGTHS = RESPONSE_LENGTH_OPTIONS.map((option) => option.value) as readonly string[];
const FORMATS = RESPONSE_FORMAT_OPTIONS.map((option) => option.value) as readonly string[];

/** Coerce anything into a valid style; unknown values fall back to the default. */
export const sanitizeResponseStyle = (value: unknown): ResponseStyle => {
  const raw = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  return {
    length: (LENGTHS.includes(raw.length as string) ? raw.length : "default") as ResponseLength,
    format: (FORMATS.includes(raw.format as string) ? raw.format : "default") as ResponseFormat,
  };
};

export const isDefaultResponseStyle = (style: ResponseStyle): boolean =>
  style.length === "default" && style.format === "default";

const getStorage = (): Storage | null => {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
};

const readAll = (): Record<string, ResponseStyle> => {
  const storage = getStorage();
  if (!storage) return {};
  try {
    const parsed: unknown = JSON.parse(storage.getItem(RESPONSE_STYLE_KEY) || "{}");
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>).map(([id, style]) => [id, sanitizeResponseStyle(style)]),
    );
  } catch {
    storage.removeItem(RESPONSE_STYLE_KEY);
    return {};
  }
};

/** The style for one conversation (default when none is set). */
export const getResponseStyle = (conversationId: string | null | undefined): ResponseStyle =>
  conversationId ? readAll()[conversationId] ?? DEFAULT_RESPONSE_STYLE : DEFAULT_RESPONSE_STYLE;

/** Save the style for one conversation; the default style removes the stored entry. */
export const setResponseStyle = (conversationId: string, style: ResponseStyle): void => {
  const storage = getStorage();
  if (!storage) return;
  const all = readAll();
  const clean = sanitizeResponseStyle(style);
  if (isDefaultResponseStyle(clean)) delete all[conversationId];
  else all[conversationId] = clean;
  try {
    if (Object.keys(all).length === 0) storage.removeItem(RESPONSE_STYLE_KEY);
    else storage.setItem(RESPONSE_STYLE_KEY, JSON.stringify(all));
  } catch {
    // Quota exceeded: the preference simply is not kept.
  }
};

export const clearResponseStyle = (conversationId: string): void =>
  setResponseStyle(conversationId, DEFAULT_RESPONSE_STYLE);

/** Request payload for the agent; undefined when nothing differs from the default. */
export const toResponseStyleRequest = (style: ResponseStyle): ResponseStyleRequest | undefined => {
  if (isDefaultResponseStyle(style)) return undefined;
  return {
    ...(style.length !== "default" ? { length: style.length } : {}),
    ...(style.format !== "default" ? { format: style.format } : {}),
  };
};

/** Short visible summary, e.g. "Concise · Bullet points" or "Default". */
export const describeResponseStyle = (style: ResponseStyle): string => {
  if (isDefaultResponseStyle(style)) return "Default";
  const parts: string[] = [];
  if (style.length !== "default") {
    parts.push(RESPONSE_LENGTH_OPTIONS.find((option) => option.value === style.length)!.label);
  }
  if (style.format !== "default") {
    parts.push(RESPONSE_FORMAT_OPTIONS.find((option) => option.value === style.format)!.label);
  }
  return parts.join(" · ");
};
