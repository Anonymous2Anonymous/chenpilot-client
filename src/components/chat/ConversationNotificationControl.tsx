"use client";

import React, { useId } from "react";
import {
  CONVERSATION_NOTIFICATION_OPTIONS,
  type ConversationNotificationLevel,
} from "@/utils/conversationNotifications";

interface ConversationNotificationControlProps {
  value: ConversationNotificationLevel;
  onChange: (level: ConversationNotificationLevel) => void;
}

/** Mute or prioritize one conversation without changing global notification settings (#670). */
export function ConversationNotificationControl({ value, onChange }: ConversationNotificationControlProps) {
  const name = useId();
  return (
    <fieldset className="space-y-1">
      <legend className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-400">Notifications</legend>
      {CONVERSATION_NOTIFICATION_OPTIONS.map((option) => (
        <label key={option.value} className="flex cursor-pointer items-start gap-2 text-sm text-gray-200">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            className="mt-1 accent-purple-500"
          />
          <span>
            {option.label}
            <span className="block text-xs text-gray-400">{option.description}</span>
          </span>
        </label>
      ))}
      <p className="pt-1 text-xs text-gray-500">
        Applies to this conversation on this device. Browser notification permission is still required.
      </p>
    </fieldset>
  );
}

export default ConversationNotificationControl;
