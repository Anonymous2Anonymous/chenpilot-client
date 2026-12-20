'use client';

import { useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '@/types';

interface IncomingMessageAnnouncerProps {
  messages: ChatMessage[];
}

function summarizeMessage(content: string): string {
  const compact = content.replace(/\s+/g, ' ').trim();
  return compact.length > 140 ? `${compact.slice(0, 137)}...` : compact;
}

export function IncomingMessageAnnouncer({ messages }: IncomingMessageAnnouncerProps) {
  const initialized = useRef(false);
  const lastAgentMessageId = useRef<string | null>(null);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    const newestAgentMessage = [...messages].reverse().find((message) => message.type === 'agent');
    if (!initialized.current) {
      initialized.current = true;
      lastAgentMessageId.current = newestAgentMessage?.id ?? null;
      return;
    }

    if (!newestAgentMessage || newestAgentMessage.id === lastAgentMessageId.current) return;
    lastAgentMessageId.current = newestAgentMessage.id;
    const summary = summarizeMessage(newestAgentMessage.content);
    setAnnouncement(summary ? `New message from ChenPilot: ${summary}` : 'New message from ChenPilot.');
  }, [messages]);

  return (
    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
      {announcement}
    </div>
  );
}