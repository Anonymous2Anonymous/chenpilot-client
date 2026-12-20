/**
 * Per-conversation notification controls (#670).
 *
 * Each conversation can follow the global chat notification setting (the default), be muted, or
 * be prioritized. The level is stored on this device only. It never grants browser permission: a
 * notification still needs `Notification.permission === "granted"`.
 *
 * - `default`: follow the global "chat" preference from Settings.
 * - `muted`: never notify for this conversation, even when chat notifications are on.
 * - `priority`: notify for this conversation even when global chat notifications are off.
 */
export const CONVERSATION_NOTIFICATIONS_KEY = "chat_conversation_notifications";

export const CONVERSATION_NOTIFICATION_OPTIONS = [
  { value: "default", label: "Use global setting", description: "Follow your chat notification setting." },
  { value: "priority", label: "Prioritize", description: "Always notify, even if chat notifications are off." },
  { value: "muted", label: "Mute", description: "Never notify for this conversation." },
] as const;

export type ConversationNotificationLevel = (typeof CONVERSATION_NOTIFICATION_OPTIONS)[number]["value"];

const LEVELS = CONVERSATION_NOTIFICATION_OPTIONS.map((option) => option.value) as readonly string[];

export const isConversationNotificationLevel = (value: unknown): value is ConversationNotificationLevel =>
  typeof value === "string" && LEVELS.includes(value);

const getStorage = (): Storage | null => {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
};

const readAll = (): Record<string, ConversationNotificationLevel> => {
  const storage = getStorage();
  if (!storage) return {};
  try {
    const parsed: unknown = JSON.parse(storage.getItem(CONVERSATION_NOTIFICATIONS_KEY) || "{}");
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>).filter(
        (entry): entry is [string, ConversationNotificationLevel] =>
          isConversationNotificationLevel(entry[1]) && entry[1] !== "default",
      ),
    );
  } catch {
    storage.removeItem(CONVERSATION_NOTIFICATIONS_KEY);
    return {};
  }
};

/** The level for one conversation (`default` when none is set). */
export const getConversationNotificationLevel = (
  conversationId: string | null | undefined,
): ConversationNotificationLevel => (conversationId ? readAll()[conversationId] ?? "default" : "default");

/** Save the level for one conversation; `default` removes the stored entry. */
export const setConversationNotificationLevel = (
  conversationId: string,
  level: ConversationNotificationLevel,
): void => {
  const storage = getStorage();
  if (!storage) return;
  const all = readAll();
  if (level === "default" || !isConversationNotificationLevel(level)) delete all[conversationId];
  else all[conversationId] = level;
  try {
    if (Object.keys(all).length === 0) storage.removeItem(CONVERSATION_NOTIFICATIONS_KEY);
    else storage.setItem(CONVERSATION_NOTIFICATIONS_KEY, JSON.stringify(all));
  } catch {
    // Quota exceeded: the preference simply is not kept.
  }
};

/**
 * Whether a new message in a conversation should notify, given the conversation's level and the
 * global chat preference. Browser permission is checked separately by the caller.
 */
export const shouldNotifyForConversation = (
  level: ConversationNotificationLevel,
  globalChatEnabled: boolean,
): boolean => {
  if (level === "muted") return false;
  if (level === "priority") return true;
  return globalChatEnabled;
};

/** Short label for the current level, shown on the control. */
export const describeConversationNotificationLevel = (level: ConversationNotificationLevel): string =>
  CONVERSATION_NOTIFICATION_OPTIONS.find((option) => option.value === level)?.label ?? "Use global setting";
