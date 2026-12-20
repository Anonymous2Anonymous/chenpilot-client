import { StellarTransaction } from '@/types';

export interface PeriodRange {
  startDate: string;
  endDate: string;
  label: string;
}

export interface TransactionComparisonResult {
  periodA: {
    label: string;
    totalAmount: number;
    transactionCount: number;
    currency: string;
  };
  periodB: {
    label: string;
    totalAmount: number;
    transactionCount: number;
    currency: string;
  };
  absoluteDifference: number;
  percentageChange: number;
}

export function filterTransactionsByPeriod(transactions: StellarTransaction[], startDate: string, endDate: string): StellarTransaction[] {
  return transactions.filter(tx => {
    const txDate = tx.created_at.split('T')[0];
    if (startDate && txDate < startDate) return false;
    if (endDate && txDate > endDate) return false;
    return true;
  });
}

export function calculatePeriodMetrics(transactions: StellarTransaction[], currency: string = 'XLM'): { totalAmount: number; transactionCount: number } {
  let totalAmount = 0;
  let transactionCount = 0;

  for (const tx of transactions) {
    const matchesCurrency = currency === 'all' || (tx.operations && tx.operations.some(op => (op.asset || 'XLM') === currency));
    if (!matchesCurrency) continue;

    transactionCount++;
    if (tx.operations) {
      for (const op of tx.operations) {
        if (currency === 'all' || (op.asset || 'XLM') === currency) {
          const amt = parseFloat(op.amount || '0');
          if (!isNaN(amt)) {
            totalAmount += amt;
          }
        }
      }
    }
  }

  return { totalAmount, transactionCount };
}

export function compareTransactionPeriods(
  transactions: StellarTransaction[],
  periodA: PeriodRange,
  periodB: PeriodRange,
  currency: string = 'XLM'
): TransactionComparisonResult {
  const txsA = filterTransactionsByPeriod(transactions, periodA.startDate, periodA.endDate);
  const txsB = filterTransactionsByPeriod(transactions, periodB.startDate, periodB.endDate);

  const metricsA = calculatePeriodMetrics(txsA, currency);
  const metricsB = calculatePeriodMetrics(txsB, currency);

  const absoluteDifference = metricsB.totalAmount - metricsA.totalAmount;
  let percentageChange = 0;
  if (metricsA.totalAmount !== 0) {
    percentageChange = (absoluteDifference / metricsA.totalAmount) * 100;
  } else if (metricsB.totalAmount !== 0) {
    percentageChange = 100;
  }

  return {
    periodA: {
      label: periodA.label || 'Period A',
      totalAmount: metricsA.totalAmount,
      transactionCount: metricsA.transactionCount,
      currency,
    },
    periodB: {
      label: periodB.label || 'Period B',
      totalAmount: metricsB.totalAmount,
      transactionCount: metricsB.transactionCount,
      currency,
    },
    absoluteDifference,
    percentageChange,
  };
}
