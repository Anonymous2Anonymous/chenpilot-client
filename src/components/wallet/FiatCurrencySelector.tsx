'use client';

import React from 'react';
import { useFiatCurrency } from '@/hooks/useFiatCurrency';
import { FiatCurrency } from '@/types/fiat';
import { Globe } from 'lucide-react';

export function FiatCurrencySelector() {
  const { currency, setCurrency } = useFiatCurrency();

  const currencies: { code: FiatCurrency; label: string }[] = [
    { code: 'USD', label: 'USD ($)' },
    { code: 'EUR', label: 'EUR (€)' },
    { code: 'GBP', label: 'GBP (£)' },
    { code: 'CAD', label: 'CAD (CA$)' },
    { code: 'JPY', label: 'JPY (¥)' },
  ];

  return (
    <div className="flex items-center gap-2">
      <Globe className="w-4 h-4 text-gray-500 dark:text-gray-400" />
      <label htmlFor="fiat-currency-select" className="text-xs font-medium text-gray-700 dark:text-gray-300">
        Display Currency:
      </label>
      <select
        id="fiat-currency-select"
        value={currency}
        onChange={(e) => setCurrency(e.target.value as FiatCurrency)}
        className="bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-xs rounded-md px-2 py-1 focus:ring-indigo-500 focus:border-indigo-500"
      >
        {currencies.map((c) => (
          <option key={c.code} value={c.code}>
            {c.label}
          </option>
        ))}
      </select>
    </div>
  );
}
