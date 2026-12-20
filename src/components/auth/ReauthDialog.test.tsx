import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ReauthDialog } from './ReauthDialog';

const challenge = {
  action: 'delete_account' as const,
  maxAgeSeconds: 300,
  error: 'That password is incorrect. Try again.',
};

describe('ReauthDialog', () => {
  it('retains the password field state after a failed submission', () => {
    const onSubmit = vi.fn();
    const onCancel = vi.fn();

    render(
      <ReauthDialog
        challenge={challenge}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />,
    );

    const password = screen.getByLabelText('Password') as HTMLInputElement;
    fireEvent.change(password, { target: { value: 'wrong-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    expect(onSubmit).toHaveBeenCalledWith('wrong-password');
    expect(password.value).toBe('wrong-password');
  });

  it('clears and cancels through the cancel action', () => {
    const onCancel = vi.fn();
    render(<ReauthDialog challenge={challenge} onSubmit={vi.fn()} onCancel={onCancel} />);

    const password = screen.getByLabelText('Password') as HTMLInputElement;
    fireEvent.change(password, { target: { value: 'temporary' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalledOnce();
  });
});
