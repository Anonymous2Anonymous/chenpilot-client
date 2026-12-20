import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import TransactionComparisonWidget from '../TransactionComparisonWidget';
import { StellarTransaction } from '@/types';

describe('TransactionComparisonWidget Component', () => {
  const mockTransactions: StellarTransaction[] = [
    {
      id: '1',
      hash: '0x1',
      ledger: 10,
      created_at: '2024-01-15T12:00:00Z',
      source_account: 'G1',
      fee_charged: '100',
      operation_count: 1,
      successful: true,
      status: 'success',
      operations: [{ id: 'o1', type: 'payment', amount: '100', asset: 'XLM', source_account: 'G1' }],
    },
    {
      id: '2',
      hash: '0x2',
      ledger: 11,
      created_at: '2024-02-15T12:00:00Z',
      source_account: 'G1',
      fee_charged: '100',
      operation_count: 1,
      successful: true,
      status: 'success',
      operations: [{ id: 'o2', type: 'payment', amount: '250', asset: 'XLM', source_account: 'G1' }],
    },
  ];

  it('renders side-by-side comparison with selected ranges and currencies', () => {
    render(<TransactionComparisonWidget transactions={mockTransactions} />);

    expect(screen.getByText('Compare Transaction Totals')).toBeInTheDocument();
    expect(screen.getByDisplayValue('XLM')).toBeInTheDocument();
    expect(screen.getByText('Period A')).toBeInTheDocument();
    expect(screen.getByText('Period B')).toBeInTheDocument();
  });

  it('allows changing the currency filter', () => {
    render(<TransactionComparisonWidget transactions={mockTransactions} />);

    const currencySelect = screen.getByLabelText('Select currency');
    fireEvent.change(currencySelect, { target: { value: 'USDC' } });
    expect(currencySelect).toHaveValue('USDC');
  });
});
