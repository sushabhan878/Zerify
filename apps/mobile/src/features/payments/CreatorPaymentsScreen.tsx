import React, { useState } from 'react';
import { ArrowUpRight, Landmark, Receipt } from 'lucide-react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { DeliverableService } from '@/services/deliverable.service';
import { PaymentService } from '@/services/payment.service';
import { space } from '@/theme';
import { Button, Card, EmptyState, ErrorState, Label, Row, Screen, Skeleton, SkeletonCards, Stack, StatCell, Tabs, Text } from '@/ui';
import { formatCurrency } from '@/utils/currency';
import { PaymentsNotice } from './CheckoutSheet';
import { DisputeList, useDisputes } from './Disputes';
import { MoneyRow } from './MoneyRow';
import { MIN_WITHDRAWAL, maskAccount } from './money';
import { PayoutDetailsSheet, usePayoutDetails } from './PayoutDetailsSheet';
import { WithdrawSheet } from './WithdrawSheet';

type Tab = 'ALL' | 'DONE' | 'WAITING' | 'DISPUTES';
const WAITING = ['PENDING', 'PROCESSING'];
const rupees = (value: number) => formatCurrency(value, 'INR', { showDecimals: true });

export function CreatorPaymentsScreen() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('ALL');
  const [sheet, setSheet] = useState<'withdraw' | 'details' | null>(null);
  const payable = useApi(['payable'], PaymentService.payable);
  const payouts = useApi(['payouts'], PaymentService.payouts);
  const work = useApi(['my-collaborations'], DeliverableService.getMyCollaborations);
  const disputes = useDisputes();
  const payout = usePayoutDetails();
  const list = payouts.data ?? [];
  const sum = (items: typeof list) => items.reduce((total, item) => total + Math.round(Number(item.amount) * 100), 0) / 100;
  const done = list.filter((item) => item.status === 'COMPLETED');
  const waiting = list.filter((item) => WAITING.includes(item.status));
  const shown = tab === 'DONE' ? done : tab === 'WAITING' ? waiting : list;
  const balance = payable.data ?? 0;
  const disputable = (work.data ?? []).flatMap((item: any) => (item.payments ?? []).filter((payment: any) => payment.status === 'SUCCESSFUL').map((payment: any) => ({ value: payment.id as string, label: (item.campaign?.title || 'Campaign') as string })));
  const refresh = () => Promise.all([['payable'], ['payouts'], ['disputes'], ['payout-account'], ['creator-profile'], ['my-collaborations']].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
  const destination = payout.details ? (payout.details.method === 'upi' ? payout.details.upiId : `${payout.details.bankName} ${maskAccount(payout.details.accountNumber)}`) : 'No payout account saved';

  return (
    <Screen title="Your" highlight="Earnings" subtitle="Balance, withdrawals and disputes" onRefresh={refresh}>
      <PaymentsNotice />
      <Card tone="purple">
        <Label color="accent">Available to withdraw</Label>
        <Stack style={{ height: 42, justifyContent: 'center' }}>{payable.isPending ? <Skeleton width={150} height={32} /> : <Text size={32} weight="extrabold" lines={1} adjustsFontSizeToFit>{payable.isError ? '—' : rupees(balance)}</Text>}</Stack>
        <Text size={12.5} color="muted" lines={1}>{payout.loading ? ' ' : destination}</Text>
        <Row gap={space.sm}><Button flex icon={ArrowUpRight} title="Withdraw" disabled={balance < MIN_WITHDRAWAL} onPress={() => setSheet('withdraw')} /><Button flex variant="outline" icon={Landmark} title={payout.details ? 'Payout details' : 'Add account'} disabled={payout.loading} onPress={() => setSheet('details')} /></Row>
      </Card>
      <Row gap={space.sm}><StatCell label="Paid out so far" value={payouts.data ? rupees(sum(done)) : '—'} /><StatCell label="On its way" value={payouts.data ? rupees(sum(waiting)) : '—'} /></Row>
      <Tabs<Tab> items={[{ value: 'ALL', label: 'All', count: list.length }, { value: 'DONE', label: 'Completed', count: done.length }, { value: 'WAITING', label: 'On its way', count: waiting.length }, { value: 'DISPUTES', label: 'Disputes', count: disputes.data?.length ?? 0 }]} value={tab} onChange={setTab} />
      {tab === 'DISPUTES' ? <DisputeList payments={disputable} brand={false} />
        : payouts.isPending ? <SkeletonCards count={3} height={92} />
          : payouts.isError && !payouts.data ? <ErrorState message={messageOf(payouts.error)} onRetry={() => void payouts.refetch()} />
            : shown.length ? shown.map((item) => <MoneyRow key={item.id} title={item.campaignTitle || 'Withdrawal'} detail={[item.brandName, item.grossAmount && Number(item.grossAmount) !== Number(item.amount) ? `${rupees(Number(item.grossAmount))} before fees` : ''].filter(Boolean).join(' · ')} amount={formatCurrency(Number(item.amount), item.currency, { showDecimals: true })} out date={item.createdAt} status={item.status} problem={item.failureReason} />)
              : <EmptyState icon={Receipt} title="Nothing here yet" message={list.length ? 'No withdrawals in this tab.' : 'Earnings are added to your balance when a brand completes a collaboration with you.'} />}
      <WithdrawSheet open={sheet === 'withdraw'} onClose={() => setSheet(null)} balance={balance} creator initial={payout.details} onDone={refresh} />
      <PayoutDetailsSheet open={sheet === 'details'} onClose={() => setSheet(null)} />
    </Screen>
  );
}
