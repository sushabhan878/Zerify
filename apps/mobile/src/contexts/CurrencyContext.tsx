import React, { createContext, useContext, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CurrencyService } from '@/services/currency.service';
import { convertCurrency, formatCurrency, normalizeCurrency } from '@/utils/currency';
import { useAuth } from './AuthContext';
import { useProfile } from './useProfile';

type Amount = number | string | null | undefined;
interface FormatOptions { compact?: boolean; showDecimals?: boolean; suffix?: string }

interface CurrencyContextValue {
  /** The currency amounts are shown in. */
  currency: string;
  format: (amount: Amount, options?: FormatOptions) => string;
  /** Converts from the amount's own currency into the user's before formatting. Display only. */
  money: (amount: Amount, from?: string | null, options?: FormatOptions) => string;
  convert: (amount: number, from?: string | null) => number;
  setCurrency: (currency: string) => Promise<void>;
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const { status, isBrand } = useAuth();
  const queryClient = useQueryClient();
  const signedIn = status === 'signedIn';
  const profile = useProfile();
  const { data: ratesData } = useQuery({ queryKey: ['currency-rates'], queryFn: CurrencyService.rates, enabled: signedIn, staleTime: 5 * 60_000 });
  const { data: preference } = useQuery({ queryKey: ['currency-preference'], queryFn: CurrencyService.preference, enabled: signedIn, staleTime: 5 * 60_000 });

  const currency = String(normalizeCurrency((isBrand ? profile.data?.currency : null) || preference?.currency || profile.data?.currency));
  const rates = ratesData?.rates;

  const value = useMemo<CurrencyContextValue>(() => {
    const number = (amount: Amount) => (typeof amount === 'string' ? Number(amount.replace(/[^0-9.-]+/g, '')) : Number(amount ?? 0)) || 0;
    const convert = (amount: number, from?: string | null) => convertCurrency(amount, from || currency, currency, rates);
    return {
      currency,
      convert,
      format: (amount, options) => formatCurrency(amount, currency, options),
      money: (amount, from, options) => formatCurrency(convert(number(amount), from), currency, options),
      setCurrency: async (next) => {
        await CurrencyService.setPreference(next);
        await Promise.all([queryClient.invalidateQueries({ queryKey: ['currency-preference'] }), queryClient.invalidateQueries({ queryKey: ['profile-summary'] })]);
      },
    };
  }, [currency, rates, queryClient]);

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  const context = useContext(CurrencyContext);
  if (!context) throw new Error('useCurrency must be used inside CurrencyProvider');
  return context;
}
