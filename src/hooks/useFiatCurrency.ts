'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { FiatCurrency, FiatRateInfo } from '@/types/fiat';
import { fetchFiatRate } from '@/services/fiatService';

const STORAGE_KEY = 'chenpilot_fiat_currency';

export function useFiatCurrency() {
  const [currency, setCurrencyState] = useState<FiatCurrency>('USD');
  const [rateInfo, setRateInfo] = useState<FiatRateInfo | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY) as FiatCurrency;
    if (stored && ['USD', 'EUR', 'GBP', 'CAD', 'JPY'].includes(stored)) {
      setCurrencyState(stored);
    }
  }, []);

  const setCurrency = useCallback((newCurrency: FiatCurrency) => {
    setCurrencyState(newCurrency);
    window.localStorage.setItem(STORAGE_KEY, newCurrency);
  }, []);

  const updateRate = useCallback(async (tokenSymbol: string = 'XLM') => {
    setIsLoading(true);
    try {
      const info = await fetchFiatRate(tokenSymbol, currency);
      setRateInfo(info);
    } catch (err) {
      console.error('Failed to fetch fiat rate', err);
    } finally {
      setIsLoading(false);
    }
  }, [currency]);

  useEffect(() => {
    updateRate('XLM');
  }, [currency, updateRate]);

  const formatFiat = useCallback((amount: string | number, tokenSymbol: string = 'XLM'): { formatted: string; rateInfo: FiatRateInfo | null } => {
    const num = typeof amount === 'string' ? parseFloat(amount) || 0 : amount;
    if (!rateInfo) {
      return { formatted: '~', rateInfo: null };
    }
    const equivalent = num * rateInfo.rate;
    const symbolMap: Record<FiatCurrency, string> = {
      USD: '$',
      EUR: '€',
      GBP: '£',
      CAD: 'CA$',
      JPY: '¥',
    };
    const symbol = symbolMap[currency] || '$';
    return {
      formatted: `${symbol}${equivalent.toFixed(2)} ${currency}`,
      rateInfo,
    };
  }, [rateInfo, currency]);

  return {
    currency,
    setCurrency,
    rateInfo,
    isLoading,
    formatFiat,
    updateRate,
  };
}
