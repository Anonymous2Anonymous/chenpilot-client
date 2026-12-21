export type TransactionDensity = 'comfortable' | 'compact';

export const TRANSACTION_DENSITY_STORAGE_KEY = 'chenpilot.transactionListDensity';
export const DEFAULT_TRANSACTION_DENSITY: TransactionDensity = 'comfortable';

export type TransactionDensityStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function isTransactionDensity(value: unknown): value is TransactionDensity {
  return value === 'comfortable' || value === 'compact';
}

export function normalizeTransactionDensity(value: unknown): TransactionDensity {
  return isTransactionDensity(value) ? value : DEFAULT_TRANSACTION_DENSITY;
}

function getDefaultStorage(): TransactionDensityStorage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getStoredTransactionDensity(
  storage: TransactionDensityStorage | null = getDefaultStorage(),
): TransactionDensity {
  if (!storage) return DEFAULT_TRANSACTION_DENSITY;
  try {
    return normalizeTransactionDensity(storage.getItem(TRANSACTION_DENSITY_STORAGE_KEY));
  } catch {
    return DEFAULT_TRANSACTION_DENSITY;
  }
}

export function setStoredTransactionDensity(
  density: TransactionDensity,
  storage: TransactionDensityStorage | null = getDefaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(TRANSACTION_DENSITY_STORAGE_KEY, density);
  } catch {
    // Storage can be unavailable in private browsing or restricted contexts.
  }
}

export function getNextTransactionDensity(density: TransactionDensity): TransactionDensity {
  return density === 'compact' ? 'comfortable' : 'compact';
}

export function getTransactionDensityLabel(density: TransactionDensity): string {
  return density === 'compact' ? 'Compact' : 'Comfortable';
}
