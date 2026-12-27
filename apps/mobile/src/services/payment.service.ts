import { api } from './api';

export interface CheckoutOrder { id: string; status: string; amount: number | string; paymentSessionId: string | null; failureReason?: string | null }
export interface Payment { id: string; status: string; amount: string; currency: string; campaignId: string | null; campaignTitle?: string | null; paymentMethod: string | null; failureReason: string | null; createdAt: string }
export interface Payout { id: string; status: string; amount: string; grossAmount: string | null; tdsAmount: string | null; netPayout: string | null; currency: string; campaignId: string | null; campaignTitle?: string | null; brandName?: string | null; failureReason: string | null; createdAt: string }
export interface WalletTransaction { id: string; type: string; description?: string | null; amount?: number | string; amountPaise?: string; status?: string; createdAt: string }
export interface BankAccount { accountNumber: string; ifscCode: string; accountHolderName: string; bankName?: string }
export interface Wallet { id: string; currency: string; balance: number; savedUpiIds: string[]; savedBankAccounts: BankAccount[]; transactions: WalletTransaction[] }
export interface Dispute { id: string; status: string; reason: string; description?: string | null; paymentId: string; createdAt: string; resolution?: string | null }

/** The provider's answer, reduced to what a screen may claim. Anything unknown is still pending. */
export type PaymentState = 'paid' | 'failed' | 'pending';
export const paymentState = (status?: string | null): PaymentState =>
  status === 'PAID' || status === 'SUCCESSFUL' ? 'paid' : ['FAILED', 'CANCELLED', 'EXPIRED'].includes(status || '') ? 'failed' : 'pending';

export const PaymentService = {
  /** Without a campaign the money goes to the brand's wallet. Card and bank details are only ever typed on Cashfree's own page. */
  createOrder: (input: { amount: number; campaignId?: string; idempotencyKey: string; returnUrl: string }) => {
    const { campaignId, ...body } = input;
    return api.post<CheckoutOrder>(campaignId ? `/campaigns/${campaignId}/payments` : '/wallet/add-money', { ...body, currency: 'INR' });
  },
  verify: (id: string, campaignId?: string) => api.post<CheckoutOrder>(campaignId ? `/payments/${id}/verify` : `/wallet/add-money/${id}/verify`),
  mine: () => api.get<Payment[]>('/payments/me'),
  wallet: () => api.get<Wallet>('/wallet'),
  withdrawFromWallet: (body: { amount: number; grossAmount?: number; payoutMethod: 'bank_transfer' | 'upi'; upiId?: string; bankAccount?: BankAccount; saveDestination: boolean }) =>
    api.post<{ status?: string; transferId?: string; referenceId?: string; newBalance?: number }>('/wallet/withdraw', { currency: 'INR', ...body }),

  payable: () => api.get<{ payableAmount?: number | string; payableBalance?: number | string }>('/payouts/me/payable').then((result) => Number(result.payableBalance ?? result.payableAmount) || 0),
  payouts: () => api.get<Payout[]>('/payouts'),
  verifyPayout: (id: string) => api.post<Payout>(`/payouts/${id}/verify`),
  payoutAccount: () => api.get<any>('/payout-accounts/me'),
  linkPayoutAccount: (body: Record<string, unknown>) => api.post<any>('/payout-accounts/onboard', body),

  disputes: () => api.get<Dispute[]>('/disputes/me'),
  raiseDispute: (paymentId: string, body: { openedBy: 'COMPANY' | 'INFLUENCER'; reason: string; description: string }) => api.post<Dispute>(`/payments/${paymentId}/dispute`, body),
};
