import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ChatMessage } from '@/types';

vi.mock('@/store', () => ({
  useAppSelector: (select: (state: unknown) => unknown) =>
    select({
      chat: { pendingMessages: new Set<string>() },
      ui: { language: 'en', translationLanguage: null },
    }),
}));

import UserMessage from './UserMessage';

const message = (delivery?: NonNullable<ChatMessage['metadata']>['delivery']): ChatMessage => ({
  id: 'm1',
  type: 'user',
  content: 'send 5 XLM',
  timestamp: new Date().toISOString(),
  metadata: delivery ? { delivery } : undefined,
});

describe('UserMessage delivery state (#266)', () => {
  it('exposes accessible names for message actions and hides decorative icons', () => {
    render(
      <UserMessage
        message={message()}
        onEdit={vi.fn()}
        onReply={vi.fn()}
      />,
    );

    for (const name of ['Copy message', 'Edit message', 'Reply in thread']) {
      const button = screen.getByRole('button', { name });
      expect(button).toHaveAttribute('title', name);
      expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    }

    fireEvent.click(screen.getByRole('button', { name: 'Edit message' }));
    const saveButton = screen.getByRole('button', { name: 'Save changes' });
    const cancelButton = screen.getByRole('button', { name: 'Cancel editing message' });

    expect(saveButton).toHaveAttribute('title', 'Save changes');
    expect(saveButton.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(cancelButton).toHaveAttribute('title', 'Cancel editing message');
    expect(cancelButton.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('hides edit after the edit window and preserves the original sent time when marked edited', () => {
    const sentAt = new Date(Date.now() - 16 * 60 * 1000).toISOString();
    const oldMessage = { ...message(), timestamp: sentAt };
    const { rerender } = render(<UserMessage message={oldMessage} onEdit={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Edit message' })).not.toBeInTheDocument();

    const editedAt = new Date().toISOString();
    rerender(
      <UserMessage
        message={{ ...message(), timestamp: sentAt, editedAt }}
        onEdit={vi.fn()}
      />,
    );
    expect(screen.getByText(/Edited · originally sent/)).toHaveAttribute('dateTime', editedAt);
    expect(screen.getByText(/Edited · originally sent/)).toHaveAttribute(
      'title',
      `Originally sent ${new Date(sentAt).toLocaleString()}`,
    );
  });

  it('offers retry only for failed messages', () => {
    const onRetry = vi.fn();
    const { rerender } = render(<UserMessage message={message('failed')} onRetry={onRetry} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Not sent');
    fireEvent.click(screen.getByRole('button', { name: /Retry/ }));
    expect(onRetry).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }));

    for (const delivery of ['queued', 'sending', 'sent'] as const) {
      rerender(<UserMessage message={message(delivery)} onRetry={onRetry} />);
      expect(screen.queryByRole('button', { name: /Retry/ })).not.toBeInTheDocument();
    }
  });

  it('shows queued and sending states', () => {
    const { rerender, container } = render(<UserMessage message={message('queued')} />);
    expect(screen.getByText(/Queued/)).toBeInTheDocument();

    rerender(<UserMessage message={message('sending')} />);
    expect(screen.getByText('Sending...')).toBeInTheDocument();

    rerender(<UserMessage message={message('sent')} />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(container.querySelector('[data-delivery="sent"]')).not.toBeNull();
  });
});
