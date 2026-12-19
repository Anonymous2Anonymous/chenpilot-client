/**
 * Time-bounded recovery for removed conversations (#673).
 *
 * When a conversation is deleted, a snapshot of it and its messages is kept on this device for
 * `RECENTLY_DELETED_RETENTION_MS`. During that window it can be restored; afterwards it is
 * purged the next time the list is read. Nothing is sent to the server: retention is local only,
 * the same scope as the conversation list itself.
 *
 * Retention rules:
 * - entries older than the retention window are dropped on every read and write;
 * - at most `RECENTLY_DELETED_LIMIT` entries are kept (oldest removed first);
 * - restoring an entry removes it from the list;
 * - malformed storage is discarded rather than trusted.
 */
import type { ChatMessage, Conversation } from "@/types";

export const RECENTLY_DELETED_KEY = "chat_recently_deleted";
/** How long a removed conversation stays recoverable: 7 days. */
export const RECENTLY_DELETED_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
export const RECENTLY_DELETED_RETENTION_DAYS = 7;
/** Upper bound on stored snapshots, so local storage cannot grow without limit. */
export const RECENTLY_DELETED_LIMIT = 20;

export interface RecentlyDeletedConversation {
  conversation: Conversation;
  messages: ChatMessage[];
  /** When it was deleted (epoch ms). */
  deletedAt: number;
  /** When it will be purged (epoch ms). */
  expiresAt: number;
}

const getStorage = (): Storage | null => {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
};

const isEntry = (value: unknown): value is RecentlyDeletedConversation => {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Partial<RecentlyDeletedConversation>;
  return (
    typeof entry.deletedAt === "number" &&
    typeof entry.expiresAt === "number" &&
    Array.isArray(entry.messages) &&
    typeof entry.conversation === "object" &&
    entry.conversation !== null &&
    typeof entry.conversation.id === "string"
  );
};

const readRaw = (): RecentlyDeletedConversation[] => {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const parsed: unknown = JSON.parse(storage.getItem(RECENTLY_DELETED_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter(isEntry) : [];
  } catch {
    storage.removeItem(RECENTLY_DELETED_KEY);
    return [];
  }
};

const write = (entries: RecentlyDeletedConversation[]): void => {
  const storage = getStorage();
  if (!storage) return;
  try {
    if (entries.length === 0) storage.removeItem(RECENTLY_DELETED_KEY);
    else storage.setItem(RECENTLY_DELETED_KEY, JSON.stringify(entries));
  } catch {
    // Quota exceeded: recovery is best effort and must never block the delete itself.
  }
};

/** Drop expired entries and enforce the size limit (newest first). */
export const pruneRecentlyDeleted = (
  entries: RecentlyDeletedConversation[],
  now: number = Date.now(),
): RecentlyDeletedConversation[] =>
  entries
    .filter((entry) => entry.expiresAt > now)
    .sort((a, b) => b.deletedAt - a.deletedAt)
    .slice(0, RECENTLY_DELETED_LIMIT);

/** Recoverable conversations, newest first. Expired entries are purged from storage. */
export const listRecentlyDeleted = (now: number = Date.now()): RecentlyDeletedConversation[] => {
  const raw = readRaw();
  const pruned = pruneRecentlyDeleted(raw, now);
  if (pruned.length !== raw.length) write(pruned);
  return pruned;
};

/** Keep a snapshot of a conversation that is being deleted. */
export const stashDeletedConversation = (
  conversation: Conversation,
  messages: ChatMessage[],
  now: number = Date.now(),
): RecentlyDeletedConversation => {
  const entry: RecentlyDeletedConversation = {
    conversation: { ...conversation, messages: undefined },
    messages,
    deletedAt: now,
    expiresAt: now + RECENTLY_DELETED_RETENTION_MS,
  };
  const others = readRaw().filter((item) => item.conversation.id !== conversation.id);
  write(pruneRecentlyDeleted([entry, ...others], now));
  return entry;
};

/** Remove and return a recoverable conversation, or null if it is missing or expired. */
export const takeRecentlyDeleted = (
  conversationId: string,
  now: number = Date.now(),
): RecentlyDeletedConversation | null => {
  const entries = listRecentlyDeleted(now);
  const entry = entries.find((item) => item.conversation.id === conversationId) ?? null;
  if (entry) write(entries.filter((item) => item !== entry));
  return entry;
};

/** Permanently delete one recoverable conversation now, instead of waiting for expiry. */
export const purgeRecentlyDeleted = (conversationId: string): void => {
  write(readRaw().filter((item) => item.conversation.id !== conversationId));
};

/** "Expires in 3 days" / "Expires in 5 hours" / "Expires in under an hour". */
export const formatTimeRemaining = (expiresAt: number, now: number = Date.now()): string => {
  const remaining = expiresAt - now;
  if (remaining <= 0) return "Expired";
  const hours = Math.floor(remaining / (60 * 60 * 1000));
  if (hours < 1) return "Expires in under an hour";
  if (hours < 24) return `Expires in ${hours} hour${hours === 1 ? "" : "s"}`;
  const days = Math.floor(hours / 24);
  return `Expires in ${days} day${days === 1 ? "" : "s"}`;
};
