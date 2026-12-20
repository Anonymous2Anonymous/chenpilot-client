"use client";

import React from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import {
  RECENTLY_DELETED_RETENTION_DAYS,
  formatTimeRemaining,
  type RecentlyDeletedConversation,
} from "@/utils/recentlyDeleted";

interface RecentlyDeletedConversationsProps {
  entries: RecentlyDeletedConversation[];
  onRestore: (conversationId: string) => void;
  /** Delete permanently now instead of waiting for the retention window to end. */
  onPurge?: (conversationId: string) => void;
  /** Current time, injectable for tests. */
  now?: number;
}

/**
 * Lists conversations removed within the retention window so they can be restored (#673).
 * Always states how long removed conversations are kept and that retention is device-local.
 */
export function RecentlyDeletedConversations({
  entries,
  onRestore,
  onPurge,
  now = Date.now(),
}: RecentlyDeletedConversationsProps) {
  if (entries.length === 0) return null;

  return (
    <section aria-labelledby="recently-deleted-heading" className="mt-6 space-y-2">
      <h3 id="recently-deleted-heading" className="text-sm font-medium text-white">
        Recently deleted
      </h3>
      <p className="text-xs text-gray-400">
        Removed conversations can be restored for {RECENTLY_DELETED_RETENTION_DAYS} days on this
        device, then they are permanently deleted.
      </p>
      <ul aria-label="Recently deleted conversations" className="space-y-2">
        {entries.map(({ conversation, expiresAt }) => (
          <li
            key={conversation.id}
            className="flex items-center justify-between gap-2 rounded-lg border border-gray-700 bg-gray-800/30 p-3"
          >
            <div className="min-w-0">
              <p className="truncate text-sm text-gray-300">{conversation.title}</p>
              <p className="text-xs text-gray-500">{formatTimeRemaining(expiresAt, now)}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => onRestore(conversation.id)}
                aria-label={`Restore ${conversation.title}`}
                className="flex items-center gap-1 rounded px-2 py-1 text-xs text-purple-300 hover:text-purple-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Restore
              </button>
              {onPurge && (
                <button
                  type="button"
                  onClick={() => onPurge(conversation.id)}
                  aria-label={`Delete ${conversation.title} permanently`}
                  className="rounded p-1 text-gray-500 hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default RecentlyDeletedConversations;
