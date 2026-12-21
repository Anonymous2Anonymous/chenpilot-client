// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TransactionDensityLayout } from '../TransactionDensityLayout';
import { TRANSACTION_DENSITY_STORAGE_KEY } from '@/utils/transactionDensity';

function renderLayout() {
  return render(
    <TransactionDensityLayout>
      <div data-testid="transaction-content">Transactions</div>
    </TransactionDensityLayout>,
  );
}

describe('TransactionDensityLayout', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('defaults to comfortable and persists a compact selection', () => {
    const { container } = renderLayout();
    const scope = container.querySelector('[data-transaction-density]');
    expect(scope?.getAttribute('data-transaction-density')).toBe('comfortable');

    const compactButton = screen.getByRole('button', { name: 'Compact' });
    expect(compactButton.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(compactButton);

    expect(scope?.getAttribute('data-transaction-density')).toBe('compact');
    expect(compactButton.getAttribute('aria-pressed')).toBe('true');
    expect(window.localStorage.getItem(TRANSACTION_DENSITY_STORAGE_KEY)).toBe('compact');
    expect(screen.getByTestId('transaction-content')).toBeTruthy();
  });

  it('restores the stored density when mounted', async () => {
    window.localStorage.setItem(TRANSACTION_DENSITY_STORAGE_KEY, 'compact');
    const { container } = renderLayout();

    await waitFor(() => {
      expect(
        container.querySelector('[data-transaction-density]')?.getAttribute('data-transaction-density'),
      ).toBe('compact');
    });

    expect(screen.getByRole('button', { name: 'Compact' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('exposes an accessible density group and named options', () => {
    renderLayout();

    expect(screen.getByRole('group', { name: 'Transaction list density' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Comfortable' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Compact' })).toBeTruthy();
  });
});
