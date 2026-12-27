import { api } from './api';

export const CurrencyService = {
  rates: () => api.get<{ base: string; rates: Record<string, number>; rateTimestamp: string }>('/currencies/rates?base=USD'),
  preference: () => api.get<{ currency?: string | null }>('/me/preferences/currency'),
  setPreference: (currency: string) => api.patch('/me/preferences/currency', { currency }),
};
