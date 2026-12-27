import React, { useState } from 'react';
import { HandCoins } from 'lucide-react-native';
import { useMutation } from '@tanstack/react-query';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { DeliverableService } from '@/services/deliverable.service';
import { Button, Card, InfoRow, Notice, SectionTitle, TextLink, useConfirm, useToast } from '@/ui';
import { formatCurrency } from '@/utils/currency';
import { CheckoutSheet } from '../payments/CheckoutSheet';
import type { CheckoutRequest } from '../payments/useCheckout';

/** Credits the creator for finished work that was not paid from reserved funds. */
export function SettlementCard({ participant, name, onDone }: { participant: any; name: string; onDone: () => unknown }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [checkout, setCheckout] = useState<CheckoutRequest | null>(null);
  const quote = useApi(['brand', 'settlement', participant.id], () => DeliverableService.getSettlementQuote(participant.id), { staleTime: 0 });
  const settle = useMutation({
    mutationFn: () => DeliverableService.settleParticipant(participant.id),
    onSuccess: (result: any) => { if (result?.credited) toast.success(`${name} has been credited`); },
    onError: (error) => { toast.error(messageOf(error)); void quote.refetch(); },
    onSettled: onDone,
  });
  const data = quote.data;
  const amount = (value: number) => formatCurrency(value, data?.currency || 'INR', { showDecimals: true });
  const missing = data?.shortfallAmount ?? 0;
  const next = async () => {
    if (!data) return;
    if (missing > 0) return setCheckout({ campaignId: participant.campaignId, title: participant.campaign?.title, amount: Math.max(1, missing) });
    if (await confirm({ title: `Credit ${amount(data.reservationAmount)}?`, message: `${name} receives this fee in their Zerify balance. This cannot be undone.`, confirmLabel: 'Credit creator' })) settle.mutate();
  };
  return (
    <Card tone="amber">
      <SectionTitle icon={HandCoins} title="Pay for finished work" subtitle="The work is complete, but the fee has not been credited yet." />
      {quote.isError ? <Notice tone="rose" action={<TextLink title="Try again" onPress={() => void quote.refetch()} />}>{messageOf(quote.error)}</Notice> : <InfoRow label={missing > 0 ? 'Still to add' : 'Fee to credit'} value={data ? amount(missing > 0 ? missing : data.reservationAmount) : '…'} strong />}
      <Button title={missing > 0 ? 'Add campaign funds' : 'Credit creator'} disabled={!data} loading={settle.isPending || quote.isFetching} onPress={() => void next()} />
      <CheckoutSheet request={checkout} onClose={() => setCheckout(null)} onPaid={() => quote.refetch()} />
    </Card>
  );
}
