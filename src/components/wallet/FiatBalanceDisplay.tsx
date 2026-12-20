'use client';

import React from 'react';
import { useFiatCurrency } from '@/hooks/useFiatCurrency';
import { LtrText } from '@/components/ui/LtrText';

interface FiatBalanceDisplayProps {
  amount: string | number;
  tokenSymbol?: string;
}

export function FiatBalanceDisplay({
  amount,
  tokenSymbol = 'XLM',
}: FiatBalanceDisplayProps) {
  const { formatFiat, currency, rateInfo, isLoading } = useFiatCurrency();
  const { formatted, rateInfo: currentRate } = formatFiat(amount, tokenSymbol);

  if (isLoading && !currentRate) {
    return <span className="text-xs text-gray-400">Loading fiat...</span>;
  }

  return (
    <div className="inline-flex flex-col text-xs text-gray-500 dark:text-gray-400">
      <LtrText>
        <span>≈ {formatted}</span>
      </LtrText>
      {currentRate && (
        <span className="text-[10px] text-gray-400 dark:text-gray-500">
          Rate: 1 {tokenSymbol} = {currentRate.rate.toFixed(4)} {currency} ({currentRate.rateSource} @ {new Date(currentRate.timestamp).toLocaleTimeString()})
        </span>
      )}
    </div>
  );
}
