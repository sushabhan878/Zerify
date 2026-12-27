import type { BankAccount, WalletTransaction } from '@/services/payment.service';
import type { ToneName } from '@/theme';
import { humanize } from '@/utils/text';

export const MIN_WITHDRAWAL = 100;
/** The server charges creators this share of each withdrawal. Brands withdraw for free. */
export const CREATOR_FEE_PERCENT = 7;

/** Fee and payout for a whole-rupee amount, worked out in paise so nothing is lost to rounding. */
export function withdrawalBreakdown(rupees: number, creator: boolean) {
  const gross = Math.round(rupees * 100);
  const fee = creator ? Math.floor((gross * CREATOR_FEE_PERCENT) / 100) : 0;
  return { gross: gross / 100, fee: fee / 100, net: (gross - fee) / 100 };
}

export function withdrawalProblem(rupees: number, balance: number, creator: boolean): string {
  if (!(rupees > 0)) return 'Enter an amount.';
  if (rupees > balance) return 'This is more than your available balance.';
  return withdrawalBreakdown(rupees, creator).net < MIN_WITHDRAWAL ? `At least ₹${MIN_WITHDRAWAL} must reach your account${creator ? ' after the fee' : ''}.` : '';
}

export interface Destination extends BankAccount { method: 'upi' | 'bank_transfer'; confirm: string; upiId: string; bankName: string }
export const NO_DESTINATION: Destination = { method: 'upi', upiId: '', accountHolderName: '', bankName: '', accountNumber: '', confirm: '', ifscCode: '' };

/** The same checks the server makes, so mistakes show up before any money moves. */
export function destinationProblem(to: Destination): string {
  if (to.method === 'upi') return /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(to.upiId.trim()) ? '' : 'Enter a valid UPI ID, such as name@okhdfcbank.';
  if (!to.accountHolderName.trim()) return 'Enter the account holder’s name.';
  if (!to.bankName.trim()) return 'Enter the bank name.';
  if (!/^\d{9,18}$/.test(to.accountNumber)) return 'Enter an account number with 9 to 18 digits.';
  if (to.accountNumber !== to.confirm) return 'The two account numbers are different.';
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(to.ifscCode) ? '' : 'Enter a valid 11-character IFSC code.';
}

export const maskAccount = (value?: string | null) => (value ? `•••• ${value.replace(/\s/g, '').slice(-4)}` : '');

const STATUS: Record<string, { label: string; tone: ToneName }> = {
  COMPLETED: { label: 'Completed', tone: 'emerald' }, SUCCESSFUL: { label: 'Paid', tone: 'emerald' }, PAID: { label: 'Paid', tone: 'emerald' }, PROCESSING: { label: 'Processing', tone: 'blue' }, PENDING: { label: 'Pending', tone: 'amber' },
  FAILED: { label: 'Failed', tone: 'rose' }, CANCELLED: { label: 'Cancelled', tone: 'slate' }, REFUNDED: { label: 'Refunded', tone: 'cyan' }, PARTIALLY_REFUNDED: { label: 'Partly refunded', tone: 'cyan' },
  OPEN: { label: 'Open', tone: 'amber' }, UNDER_REVIEW: { label: 'Under review', tone: 'blue' }, WAITING_FOR_COMPANY: { label: 'Waiting for brand', tone: 'amber' }, WAITING_FOR_INFLUENCER: { label: 'Waiting for creator', tone: 'amber' }, RESOLVED: { label: 'Resolved', tone: 'emerald' }, CLOSED: { label: 'Closed', tone: 'slate' },
};
export const moneyStatus = (status?: string | null) => STATUS[status || ''] || { label: humanize(status) || 'Pending', tone: 'slate' as ToneName };

/** A wallet entry in plain words. Withdrawals are stored as adjustments whose text starts with “Withdrawal”. */
export function walletEntry(entry: WalletTransaction) {
  const amount = entry.amountPaise !== undefined ? Number(entry.amountPaise) / 100 : Number(entry.amount) || 0;
  const withdrawal = entry.type === 'ADJUSTMENT' && /withdrawal/i.test(entry.description || '');
  const out = withdrawal || entry.type === 'CAMPAIGN_DEBIT';
  const title = withdrawal ? 'Withdrawal' : entry.type === 'CAMPAIGN_DEBIT' ? 'Campaign funding' : entry.type === 'TOPUP' ? 'Money added' : entry.type === 'REFUND' ? 'Refund' : 'Adjustment';
  // Internal references in square brackets mean nothing to the reader.
  return { amount, out, title, detail: (entry.description || '').replace(/\s*\[[^\]]*\]/g, '').trim() };
}
