'use client';

import type { TransactionDensity } from '@/utils/transactionDensity';

interface TransactionDensityToggleProps {
  density: TransactionDensity;
  onChange: (density: TransactionDensity) => void;
  className?: string;
}

const DENSITY_OPTIONS: ReadonlyArray<{ value: TransactionDensity; label: string }> = [
  { value: 'comfortable', label: 'Comfortable' },
  { value: 'compact', label: 'Compact' },
];

export function TransactionDensityToggle({
  density,
  onChange,
  className = '',
}: TransactionDensityToggleProps) {
  return (
    <div
      role="group"
      aria-label="Transaction list density"
      className={`inline-flex items-center rounded-lg border border-gray-200 bg-white p-1 shadow-sm dark:border-gray-700 dark:bg-gray-900 ${className}`.trim()}
    >
      {DENSITY_OPTIONS.map((option) => {
        const selected = density === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              selected
                ? 'bg-blue-600 text-white'
                : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
