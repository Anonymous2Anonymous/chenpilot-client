"use client";

import React from "react";
import { History, Users, X } from "lucide-react";
import type { ConversationActivityEvent, ConversationParticipant } from "@/types";
import { describeActivityEvent, roleLabel } from "@/utils/conversationDetails";
import type { ConversationNotificationLevel } from "@/utils/conversationNotifications";
import { ConversationNotificationControl } from "./ConversationNotificationControl";

interface ConversationDetailsPanelProps {
  title: string;
  participants: ConversationParticipant[];
  activity: ConversationActivityEvent[];
  currentUserId?: string;
  notificationLevel: ConversationNotificationLevel;
  onNotificationLevelChange: (level: ConversationNotificationLevel) => void;
  onClose: () => void;
}

const formatTimestamp = (value: string): string => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
};

/**
 * Conversation details (#670, #671, #672): who is in the conversation and their roles, system
 * events (renames, membership and role changes) kept apart from messages, and the notification
 * level for this conversation.
 */
export function ConversationDetailsPanel({
  title,
  participants,
  activity,
  currentUserId,
  notificationLevel,
  onNotificationLevelChange,
  onClose,
}: ConversationDetailsPanelProps) {
  return (
    <aside
      aria-label="Conversation details"
      className="w-full space-y-5 rounded-xl border border-gray-800 bg-[#1A1A2E] p-4 text-sm text-gray-200 shadow-xl"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-wide text-gray-400">Conversation details</p>
          <h2 className="truncate text-base font-medium text-white" title={title}>{title}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close conversation details"
          className="rounded p-1 text-gray-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>

      <section aria-labelledby="conversation-participants-heading">
        <h3 id="conversation-participants-heading" className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-gray-400">
          <Users aria-hidden="true" className="h-3.5 w-3.5" />
          Participants ({participants.length})
        </h3>
        <ul className="space-y-1.5">
          {participants.map((participant) => {
            const isYou = Boolean(currentUserId) && participant.id === currentUserId;
            return (
              <li key={participant.id} className="flex min-w-0 items-center justify-between gap-2">
                <span className="min-w-0 truncate" title={participant.displayName}>
                  {participant.displayName}
                  {isYou && <span className="ml-1 text-xs text-gray-400">(you)</span>}
                </span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${
                    participant.role === "agent" ? "bg-purple-600/20 text-purple-200" : "bg-gray-700/60 text-gray-200"
                  }`}
                >
                  {roleLabel(participant.role)}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="conversation-activity-heading">
        <h3 id="conversation-activity-heading" className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-gray-400">
          <History aria-hidden="true" className="h-3.5 w-3.5" />
          Activity
        </h3>
        {activity.length === 0 ? (
          <p className="text-xs text-gray-500">No activity yet.</p>
        ) : (
          <ol className="space-y-2 border-l border-gray-700 pl-3" aria-label="Conversation activity timeline">
            {activity.map((event) => (
              <li key={event.id}>
                <p>{describeActivityEvent(event)}</p>
                <time dateTime={event.timestamp} className="text-xs text-gray-500">
                  {formatTimestamp(event.timestamp)}
                </time>
              </li>
            ))}
          </ol>
        )}
      </section>

      <ConversationNotificationControl value={notificationLevel} onChange={onNotificationLevelChange} />
    </aside>
  );
}

export default ConversationDetailsPanel;
