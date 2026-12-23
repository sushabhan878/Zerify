'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useApiQuery } from '@/hooks/useApiQuery';
import { useToast } from '@/components/ui/Toast';
import { DeliverableService } from '@/services/deliverable.service';
import type { StartFundingQuote } from '@/services/campaign.service';
import { formatCurrency } from '@/utils/currency';
import BrandDepositFundsModal from '@/components/dashboard/payment-views/BrandDepositFundsModal';

interface Props {
  participantId: string;
  campaignId: string;
  campaignTitle?: string;
  onRefresh: () => void;
}

export default function CompletedCollaborationPayment({ participantId, campaignId, campaignTitle, onRefresh }: Props) {
  const { toastSuccess, toastError } = useToast();
  const [busy, setBusy] = useState(false);
  const [shortfall, setShortfall] = useState<number | null>(null);
  const quote = useApiQuery<StartFundingQuote>(`/participants/${participantId}/settlement-quote`);

  async function credit() {
    if (!quote.data || busy) return;
    if (quote.data.shortfallAmount > 0) {
      setShortfall(quote.data.shortfallAmount);
      return;
    }

    setBusy(true);
    try {
      const result = await DeliverableService.settleParticipant(participantId);
      if (result.credited) toastSuccess('Creator payable credited.');
      onRefresh();
    } catch (error) {
      toastError(error instanceof Error ? error.message : 'Could not credit creator payment');
      void quote.refetch();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border border-white/10 p-4 light:border-slate-200">
      <h4 className="font-semibold">Completed work payment</h4>
      {quote.isError && (
        <p role="alert" className="text-sm">
          {quote.error.message} <button type="button" className="underline" onClick={() => void quote.refetch()}>Retry</button>
        </p>
      )}
      {quote.data && quote.data.shortfallAmount > 0 && (
        <p className="text-sm">Additional funding required: {formatCurrency(quote.data.shortfallAmount, quote.data.currency)}</p>
      )}
      <button type="button" disabled={!quote.data || quote.isFetching || busy} onClick={() => void credit()}
        className="inline-flex items-center gap-2 rounded-xl bg-purple-700 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-600 focus-visible:ring-2 focus-visible:ring-purple-400 disabled:opacity-50">
        {(quote.isFetching || busy) && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {quote.data?.shortfallAmount ? 'Add campaign funds' : 'Credit creator payment'}
      </button>
      <BrandDepositFundsModal
        isOpen={shortfall !== null}
        initialAmount={shortfall === null ? undefined : Math.max(1, shortfall)}
        campaignId={campaignId}
        campaignTitle={campaignTitle}
        onClose={() => setShortfall(null)}
        onSuccess={() => { setShortfall(null); void quote.refetch(); }}
      />
    </section>
  );
}
