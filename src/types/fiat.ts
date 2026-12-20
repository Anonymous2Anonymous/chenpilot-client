export type FiatCurrency = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'JPY';

export interface FiatRateInfo {
  currency: FiatCurrency;
  rate: number;
  rateSource: string;
  timestamp: string;
}
