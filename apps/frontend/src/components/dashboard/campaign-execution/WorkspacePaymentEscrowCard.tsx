'use client';

import { formatCurrency } from '@/utils/currency';
import { panel } from './ExecutionUi';

interface PayoutItem {
  id: string;
  status: string;
  currency: string;
  amount?: number;
  createdAt: string;
}

const payoutLabels: Record<string, string> = {
  COMPLETED: 'Paid',
  PROCESSING: 'Processing',
  PENDING: 'Pending',
  FAILED: 'Failed',
  CANCELLED: 'Cancelled',
};

interface WorkspacePaymentEscrowCardProps {
  agreedAmount?: number;
  agreedCurrency?: string;
  allocationStatus?: string;
  payouts?: PayoutItem[];
}

export default function WorkspacePaymentEscrowCard({
  agreedAmount = 0,
  agreedCurrency = 'INR',
  allocationStatus,
  payouts = [],
}: WorkspacePaymentEscrowCardProps) {
  return (
    <section id="campaign-payment" className={`${panel} space-y-5 p-6 sm:p-7`}>
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4 light:border-slate-200">
        <h3 className="text-base font-bold text-white light:text-slate-900 sm:text-lg">
          Payment
        </h3>
        <div className="text-right">
          <p className="text-xs text-slate-400 light:text-slate-600">Agreed compensation</p>
          <p className="text-lg font-bold text-white light:text-slate-900">
            {formatCurrency(agreedAmount, agreedCurrency)}
          </p>
        </div>
      </header>

      {allocationStatus === 'ALLOCATED' && (
        <p className="text-sm text-slate-300 light:text-slate-700">Funds reserved for this collaboration.</p>
      )}
      {allocationStatus === 'RELEASED' && (
        <p className="text-sm text-emerald-400 light:text-emerald-700">Creator payable credited.</p>
      )}
      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-slate-200 light:text-slate-900">Campaign payouts</h4>
        {payouts.length === 0 ? (
          <p className="text-sm text-slate-400 light:text-slate-600">No payouts have been recorded for this collaboration.</p>
        ) : (
          <ul className="divide-y divide-white/10 light:divide-slate-200">
            {payouts.map((payout) => (
              <li key={payout.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                <span className="font-medium text-white light:text-slate-900">
                  {payout.amount !== undefined ? formatCurrency(payout.amount, payout.currency) : 'Amount unavailable'}
                </span>
                <span className="text-slate-300 light:text-slate-700">
                  {payoutLabels[payout.status] ?? 'Status unavailable'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
