import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { api } = vi.hoisted(() => ({
  api: { getAuditLogs: vi.fn(), exportAuditLogs: vi.fn() },
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/store', () => ({
  useAppSelector: (select: (state: unknown) => unknown) => select({
    auth: { isAuthenticated: true, user: { id: 'admin-1', email: 'admin@example.test', name: 'Admin' } },
  }),
}));
vi.mock('@/components/layout/ChatLayout', () => ({
  ChatLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/services/api', () => ({ default: api }));
vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));

import AdminAuditLogsPage from './page';

const log = {
  id: 'audit-1',
  userId: 'user-1',
  userEmail: 'user@example.test',
  userName: 'User',
  action: 'transaction.send',
  resource: 'transaction',
  description: 'Payment sent',
  metadata: {},
  severity: 'info',
  status: 'success',
  timestamp: '2026-11-20T12:00:00.000Z',
  createdAt: '2026-11-20T12:00:00.000Z',
} as const;

function response(logs = [log], total = logs.length, totalPages = 1) {
  return { success: true, data: { logs, total, page: 1, limit: 25, totalPages } };
}

describe('Admin audit filters and pagination', () => {
  beforeEach(() => {
    api.getAuditLogs.mockReset().mockResolvedValue(response());
    api.exportAuditLogs.mockReset();
    window.history.replaceState({}, '', '/admin/audit');
  });

  afterEach(() => {
    cleanup();
    window.history.replaceState({}, '', '/');
  });

  it('applies shareable event/date filters and preserves them when paginating', async () => {
    window.history.replaceState(
      {},
      '',
      '/admin/audit?action=transaction.send&startDate=2026-11-01&endDate=2026-11-30',
    );
    api.getAuditLogs.mockResolvedValue(response([log], 50, 2));

    render(<AdminAuditLogsPage />);

    await waitFor(() => expect(api.getAuditLogs).toHaveBeenCalledTimes(1));
    expect(api.getAuditLogs.mock.calls[0][0]).toMatchObject({
      action: 'transaction.send',
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      page: 1,
    });
    expect(screen.getByLabelText('Event type')).toHaveValue('transaction.send');
    expect(screen.getByLabelText('Audit start date')).toHaveValue('2026-11-01');
    expect(screen.getByLabelText('Audit end date')).toHaveValue('2026-11-30');

    fireEvent.click(screen.getByRole('button', { name: '2' }));
    await waitFor(() => expect(api.getAuditLogs).toHaveBeenCalledTimes(2));
    expect(api.getAuditLogs.mock.calls[1][0]).toMatchObject({
      action: 'transaction.send',
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      page: 2,
    });
  });

  it('clears event/date filters and returns to the first page', async () => {
    window.history.replaceState(
      {},
      '',
      '/admin/audit?action=transaction.send&startDate=2026-11-01&endDate=2026-11-30&page=3',
    );
    api.getAuditLogs.mockResolvedValue(response([], 0, 0));

    render(<AdminAuditLogsPage />);
    await screen.findByRole('button', { name: 'Clear Filters' });
    await waitFor(() => expect(api.getAuditLogs).toHaveBeenCalledTimes(2));
    expect(api.getAuditLogs.mock.calls[1][0]).toMatchObject({ page: 1 });

    fireEvent.click(screen.getByRole('button', { name: 'Clear Filters' }));
    await waitFor(() => expect(api.getAuditLogs).toHaveBeenCalledTimes(3));

    expect(api.getAuditLogs.mock.calls[2][0]).toMatchObject({ page: 1 });
    expect(api.getAuditLogs.mock.calls[2][0]).not.toHaveProperty('action');
    expect(api.getAuditLogs.mock.calls[2][0]).not.toHaveProperty('startDate');
    expect(api.getAuditLogs.mock.calls[2][0]).not.toHaveProperty('endDate');
    await waitFor(() => expect(window.location.search).toBe(''));
  });
});
