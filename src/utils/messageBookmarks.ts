import type { ChatMessage } from "@/types";

const STORAGE_KEY = "chenpilot_message_bookmarks_v1";

export interface MessageBookmark {
  conversationId: string;
  conversationTitle: string;
  message: ChatMessage;
  savedAt: string;
}

export function readMessageBookmarks(): MessageBookmark[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is MessageBookmark =>
        typeof item === "object" && item !== null &&
        typeof item.conversationId === "string" &&
        typeof item.conversationTitle === "string" &&
        typeof item.savedAt === "string" &&
        typeof item.message === "object" && item.message !== null &&
        typeof item.message.id === "string",
    );
  } catch {
    return [];
  }
}

function writeMessageBookmarks(bookmarks: MessageBookmark[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bookmarks));
  } catch {
    // Keep the current view usable when browser storage is unavailable.
  }
}

export function toggleMessageBookmark(
  bookmark: Omit<MessageBookmark, "savedAt">,
): MessageBookmark[] {
  const bookmarks = readMessageBookmarks();
  const exists = bookmarks.some(
    (item) => item.conversationId === bookmark.conversationId && item.message.id === bookmark.message.id,
  );
  const next = exists
    ? bookmarks.filter(
        (item) => item.conversationId !== bookmark.conversationId || item.message.id !== bookmark.message.id,
      )
    : [{ ...bookmark, savedAt: new Date().toISOString() }, ...bookmarks];
  writeMessageBookmarks(next);
  return next;
}

export function removeMessageBookmark(conversationId: string, messageId: string): MessageBookmark[] {
  const next = readMessageBookmarks().filter(
    (item) => item.conversationId !== conversationId || item.message.id !== messageId,
  );
  writeMessageBookmarks(next);
  return next;
}
