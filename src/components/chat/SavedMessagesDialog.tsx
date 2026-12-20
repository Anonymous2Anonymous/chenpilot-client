"use client";

import { Bookmark, ExternalLink, Trash2, X } from "lucide-react";
import type { MessageBookmark } from "@/utils/messageBookmarks";

interface SavedMessagesDialogProps {
  bookmarks: MessageBookmark[];
  onClose: () => void;
  onOpen: (bookmark: MessageBookmark) => void;
  onRemove: (bookmark: MessageBookmark) => void;
}

function messagePreview(content: unknown): string {
  const text = typeof content === "string" ? content : JSON.stringify(content);
  return text.replace(/\s+/g, " ").trim();
}

export function SavedMessagesDialog({ bookmarks, onClose, onOpen, onRemove }: SavedMessagesDialogProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section role="dialog" aria-modal="true" aria-labelledby="saved-messages-title" className="max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-gray-700 bg-gray-950 p-5 text-white shadow-2xl">
        <header className="mb-4 flex items-center justify-between gap-3">
          <h2 id="saved-messages-title" className="flex items-center gap-2 text-lg font-semibold">
            <Bookmark aria-hidden="true" className="h-5 w-5 text-amber-300" /> Saved messages
          </h2>
          <button type="button" onClick={onClose} aria-label="Close saved messages" className="rounded p-1 text-gray-400 hover:text-white">
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </header>
        {bookmarks.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-400">No saved messages yet.</p>
        ) : (
          <ul className="divide-y divide-gray-800">
            {bookmarks.map((bookmark) => (
              <li key={`${bookmark.conversationId}:${bookmark.message.id}`} className="py-3">
                <div className="mb-1 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs text-gray-400">{bookmark.conversationTitle} · {bookmark.message.type}</p>
                    <p className="mt-1 line-clamp-3 break-words text-sm text-gray-100">{messagePreview(bookmark.message.content)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button type="button" onClick={() => onOpen(bookmark)} aria-label={`Open ${bookmark.conversationTitle}`} title="Open message" className="rounded p-2 text-gray-400 hover:bg-gray-800 hover:text-white">
                      <ExternalLink aria-hidden="true" className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => onRemove(bookmark)} aria-label="Remove saved message" title="Remove saved message" className="rounded p-2 text-gray-400 hover:bg-gray-800 hover:text-red-300">
                      <Trash2 aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <time className="text-[11px] text-gray-500" dateTime={bookmark.message.timestamp}>{new Date(bookmark.message.timestamp).toLocaleString()}</time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
