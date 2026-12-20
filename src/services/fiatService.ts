import { FiatCurrency, FiatRateInfo } from '@/types/fiat';

const MOCK_RATES: Record<FiatCurrency, { rate: number; source: string }> = {
  USD: { rate: 0.12, source: 'Stellar DEX / CoinGecko' },
  EUR: { rate: 0.11, source: 'Stellar DEX / ECB' },
  GBP: { rate: 0.095, source: 'Stellar DEX / Bank of England' },
  CAD: { rate: 0.16, source: 'Stellar DEX / Bank of Canada' },
  JPY: { rate: 18.50, source: 'Stellar DEX / Bank of Japan' },
};

export async function fetchFiatRate(tokenSymbol: string, currency: FiatCurrency): Promise<FiatRateInfo> {
  // Simulate rate fetch for XLM or other assets
  const baseRate = MOCK_RATES[currency]?.rate || 0.12;
  const multiplier = tokenSymbol.toUpperCase() === 'USDC' ? (currency === 'EUR' ? 0.92 : currency === 'GBP' ? 0.79 : currency === 'CAD' ? 1.35 : currency === 'JPY' ? 150 : 1) : 1;
  
  return {
    currency,
    rate: baseRate * multiplier,
    rateSource: MOCK_RATES[currency]?.source || 'Stellar DEX Oracle',
    timestamp: new Date().toISOString(),
  };
}
