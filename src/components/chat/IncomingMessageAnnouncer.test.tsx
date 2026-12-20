import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '@/types';
import { IncomingMessageAnnouncer } from './IncomingMessageAnnouncer';

const agentMessage = (id: string, content: string): ChatMessage => ({
  id,
  type: 'agent',
  content,
  timestamp: '2026-11-30T12:00:00.000Z',
});

describe('IncomingMessageAnnouncer', () => {
  it('does not announce the initial transcript, then announces only a new agent message', () => {
    const initialMessages = [agentMessage('old', 'Earlier response')];
    const { rerender } = render(<IncomingMessageAnnouncer messages={initialMessages} />);
    const liveRegion = screen.getByRole('status');

    expect(liveRegion).toHaveTextContent('');
    rerender(<IncomingMessageAnnouncer messages={[...initialMessages, agentMessage('new', 'The balance is ready.')] } />);
    expect(liveRegion).toHaveTextContent('New message from ChenPilot: The balance is ready.');

    rerender(<IncomingMessageAnnouncer messages={[...initialMessages, agentMessage('new', 'The balance is ready.')]} />);
    expect(liveRegion).toHaveTextContent('New message from ChenPilot: The balance is ready.');
  });

  it('keeps announcements brief for long messages', () => {
    const { rerender } = render(<IncomingMessageAnnouncer messages={[]} />);
    rerender(<IncomingMessageAnnouncer messages={[agentMessage('new', 'A'.repeat(200))]} />);

    const announcement = screen.getByRole('status').textContent ?? '';
    expect(announcement.length).toBeLessThan(180);
    expect(announcement).toMatch(/^New message from ChenPilot: A+\.\.\.$/);
  });
});