'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  DEFAULT_TRANSACTION_DENSITY,
  TRANSACTION_DENSITY_STORAGE_KEY,
  getStoredTransactionDensity,
  setStoredTransactionDensity,
} from '@/utils/transactionDensity';
import type { TransactionDensity } from '@/utils/transactionDensity';
import { TransactionDensityToggle } from './TransactionDensityToggle';

const TRANSACTION_DENSITY_STYLES = `
[data-transaction-density="compact"] table tbody tr > td,
[data-transaction-density="compact"] table tbody tr > th,
[data-transaction-density="compact"] [role="row"] > [role="cell"],
[data-transaction-density="compact"] [role="row"] > [role="gridcell"] {
  padding-top: 0.25rem !important;
  padding-bottom: 0.25rem !important;
  line-height: 1.25 !important;
}
[data-transaction-density="compact"] [data-transaction-row],
[data-transaction-density="compact"] .transaction-row {
  padding-top: 0.375rem !important;
  padding-bottom: 0.375rem !important;
  min-height: 0 !important;
}
[data-transaction-density="compact"] [data-transaction-list-item],
[data-transaction-density="compact"] .transaction-list-item {
  padding-top: 0.5rem !important;
  padding-bottom: 0.5rem !important;
}
`;

interface TransactionDensityLayoutProps {
  children: ReactNode;
}

export function TransactionDensityLayout({ children }: TransactionDensityLayoutProps) {
  const [density, setDensity] = useState<TransactionDensity>(DEFAULT_TRANSACTION_DENSITY);

  useEffect(() => {
    setDensity(getStoredTransactionDensity());
  }, []);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === TRANSACTION_DENSITY_STORAGE_KEY) {
        setDensity(getStoredTransactionDensity());
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const handleChange = useCallback((nextDensity: TransactionDensity) => {
    setDensity(nextDensity);
    setStoredTransactionDensity(nextDensity);
  }, []);

  return (
    <div data-transaction-density={density} className="transaction-density-scope">
      <style dangerouslySetInnerHTML={{ __html: TRANSACTION_DENSITY_STYLES }} />
      <div className="flex justify-end px-4 pt-4 sm:px-6">
        <TransactionDensityToggle density={density} onChange={handleChange} />
      </div>
      {children}
    </div>
  );
}
