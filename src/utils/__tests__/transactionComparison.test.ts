import { describe, it, expect } from 'vitest';
import { compareTransactionPeriods, filterTransactionsByPeriod, calculatePeriodMetrics } from '../transactionComparison';
import { StellarTransaction } from '@/types';

describe('transactionComparison utilities', () => {
  const mockTxs: StellarTransaction[] = [
    {
      id: '1',
      hash: '0x1',
      ledger: 10,
      created_at: '2024-01-10T12:00:00Z',
      source_account: 'G1',
      fee_charged: '100',
      operation_count: 1,
      successful: true,
      status: 'success',
      operations: [{ id: 'o1', type: 'payment', amount: '150', asset: 'XLM', source_account: 'G1' }],
    },
    {
      id: '2',
      hash: '0x2',
      ledger: 11,
      created_at: '2024-01-20T12:00:00Z',
      source_account: 'G1',
      fee_charged: '100',
      operation_count: 1,
      successful: true,
      status: 'success',
      operations: [{ id: 'o2', type: 'payment', amount: '300', asset: 'XLM', source_account: 'G1' }],
    },
    {
      id: '3',
      hash: '0x3',
      ledger: 12,
      created_at: '2024-02-10T12:00:00Z',
      source_account: 'G1',
      fee_charged: '100',
      operation_count: 1,
      successful: true,
      status: 'success',
      operations: [{ id: 'o3', type: 'payment', amount: '500', asset: 'USDC', source_account: 'G1' }],
    },
  ];

  it('filters transactions by date range correctly', () => {
    const filtered = filterTransactionsByPeriod(mockTxs, '2024-01-01', '2024-01-31');
    expect(filtered.length).toBe(2);
  });

  it('calculates metrics for specific currency', () => {
    const filtered = filterTransactionsByPeriod(mockTxs, '2024-01-01', '2024-01-31');
    const metrics = calculatePeriodMetrics(filtered, 'XLM');
    expect(metrics.totalAmount).toBe(450);
    expect(metrics.transactionCount).toBe(2);
  });

  it('compares two transaction periods correctly side by side with selected currencies', () => {
    const periodA = { startDate: '2024-01-01', endDate: '2024-01-31', label: 'January' };
    const periodB = { startDate: '2024-02-01', endDate: '2024-02-28', label: 'February' };

    const result = compareTransactionPeriods(mockTxs, periodA, periodB, 'USDC');
    expect(result.periodA.totalAmount).toBe(0);
    expect(result.periodB.totalAmount).toBe(500);
    expect(result.absoluteDifference).toBe(500);
    expect(result.periodA.currency).toBe('USDC');
    expect(result.periodB.currency).toBe('USDC');
  });
});
