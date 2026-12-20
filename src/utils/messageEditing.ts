import type { ChatMessage } from "@/types";

export const MESSAGE_EDIT_WINDOW_MS = 15 * 60 * 1000;

export function isMessageWithinEditWindow(message: ChatMessage, now = Date.now()): boolean {
  const sentAt = Date.parse(message.timestamp);
  return Number.isFinite(sentAt) && now >= sentAt && now - sentAt <= MESSAGE_EDIT_WINDOW_MS;
}
