import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_TRANSACTION_DENSITY,
  TRANSACTION_DENSITY_STORAGE_KEY,
  getNextTransactionDensity,
  getStoredTransactionDensity,
  getTransactionDensityLabel,
  isTransactionDensity,
  normalizeTransactionDensity,
  setStoredTransactionDensity,
} from '../transactionDensity';

describe('transactionDensity utilities', () => {
  it('normalizes invalid values to the default', () => {
    expect(isTransactionDensity('compact')).toBe(true);
    expect(isTransactionDensity('comfortable')).toBe(true);
    expect(isTransactionDensity('dense')).toBe(false);
    expect(normalizeTransactionDensity('compact')).toBe('compact');
    expect(normalizeTransactionDensity('dense')).toBe(DEFAULT_TRANSACTION_DENSITY);
    expect(normalizeTransactionDensity(null)).toBe(DEFAULT_TRANSACTION_DENSITY);
  });

  it('reads and writes the persisted preference', () => {
    const storage = {
      getItem: vi.fn(() => 'compact'),
      setItem: vi.fn(),
    };

    expect(getStoredTransactionDensity(storage)).toBe('compact');
    expect(storage.getItem).toHaveBeenCalledWith(TRANSACTION_DENSITY_STORAGE_KEY);

    setStoredTransactionDensity('comfortable', storage);
    expect(storage.setItem).toHaveBeenCalledWith(TRANSACTION_DENSITY_STORAGE_KEY, 'comfortable');
  });

  it('falls back safely when storage throws or returns junk', () => {
    const throwingStorage = {
      getItem: vi.fn(() => {
        throw new Error('blocked');
      }),
      setItem: vi.fn(() => {
        throw new Error('blocked');
      }),
    };

    expect(getStoredTransactionDensity(throwingStorage)).toBe(DEFAULT_TRANSACTION_DENSITY);
    expect(() => setStoredTransactionDensity('compact', throwingStorage)).not.toThrow();

    const junkStorage = { getItem: vi.fn(() => 'junk'), setItem: vi.fn() };
    expect(getStoredTransactionDensity(junkStorage)).toBe(DEFAULT_TRANSACTION_DENSITY);
  });

  it('toggles and labels density values', () => {
    expect(getNextTransactionDensity('comfortable')).toBe('compact');
    expect(getNextTransactionDensity('compact')).toBe('comfortable');
    expect(getTransactionDensityLabel('comfortable')).toBe('Comfortable');
    expect(getTransactionDensityLabel('compact')).toBe('Compact');
  });
});
