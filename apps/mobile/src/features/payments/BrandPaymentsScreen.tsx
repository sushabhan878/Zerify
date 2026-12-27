import React, { useState } from 'react';
import { ArrowUpRight, FileCheck2, Plus, Receipt } from 'lucide-react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { PaymentService } from '@/services/payment.service';
import { space } from '@/theme';
import { Button, Card, EmptyState, ErrorState, Label, Row, Screen, Skeleton, SkeletonCards, Stack, StatCell, Tabs, Text } from '@/ui';
import { formatCurrency } from '@/utils/currency';
import { CheckoutSheet, PaymentsNotice } from './CheckoutSheet';
import { DisputeList, useDisputes } from './Disputes';
import { MoneyRow } from './MoneyRow';
import { MIN_WITHDRAWAL, walletEntry } from './money';
import type { CheckoutRequest } from './useCheckout';
import { WithdrawSheet } from './WithdrawSheet';

type Tab = 'WALLET' | 'CAMPAIGNS' | 'DISPUTES';
const rupees = (value: number) => formatCurrency(value, 'INR', { showDecimals: true });

export function BrandPaymentsScreen() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('WALLET');
  const [checkout, setCheckout] = useState<CheckoutRequest | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const wallet = useApi(['wallet'], PaymentService.wallet);
  const payments = useApi(['payments'], PaymentService.mine);
  const disputes = useDisputes();
  const refresh = () => Promise.all([['wallet'], ['payments'], ['disputes'], ['brand']].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
  const entries = wallet.data?.transactions ?? [];
  // Wallet top-ups have no campaign and already appear in the wallet history.
  const funding = (payments.data ?? []).filter((payment) => payment.campaignId);
  const paid = funding.filter((payment) => payment.status === 'SUCCESSFUL');
  const balance = wallet.data?.balance ?? 0;
  const active = tab === 'WALLET' ? wallet : payments;
  const total = (statuses: string[]) => rupees(funding.filter((payment) => statuses.includes(payment.status)).reduce((sum, payment) => sum + Math.round(Number(payment.amount) * 100), 0) / 100);

  return (
    <Screen title="Wallet &" highlight="Payments" subtitle="Add money, fund campaigns and withdraw" onRefresh={refresh}>
      <PaymentsNotice />
      <Card tone="purple">
        <Label color="accent">Wallet balance</Label>
        <Stack style={{ height: 42, justifyContent: 'center' }}>{wallet.isPending ? <Skeleton width={150} height={32} /> : <Text size={32} weight="extrabold" lines={1} adjustsFontSizeToFit>{wallet.isError && !wallet.data ? '—' : rupees(balance)}</Text>}</Stack>
        <Row gap={space.sm}><Button flex icon={Plus} title="Add money" onPress={() => setCheckout({})} /><Button flex variant="outline" icon={ArrowUpRight} title="Withdraw" disabled={balance < MIN_WITHDRAWAL} onPress={() => setWithdrawing(true)} /></Row>
      </Card>
      <Row gap={space.sm}><StatCell label="Campaign funding" value={payments.data ? total(['SUCCESSFUL']) : '—'} /><StatCell label="Being confirmed" value={payments.data ? total(['PENDING', 'PROCESSING']) : '—'} /></Row>
      <Button variant="soft" icon={FileCheck2} title="Billing and GST details" onPress={() => router.navigate({ pathname: '/settings', params: { tab: 'billing' } })} />
      <Tabs<Tab> items={[{ value: 'WALLET', label: 'Wallet', count: entries.length }, { value: 'CAMPAIGNS', label: 'Campaigns', count: funding.length }, { value: 'DISPUTES', label: 'Disputes', count: disputes.data?.length ?? 0 }]} value={tab} onChange={setTab} />
      {tab === 'DISPUTES' ? <DisputeList brand payments={paid.map((payment) => ({ value: payment.id, label: payment.campaignTitle || 'Campaign', description: rupees(Number(payment.amount)) }))} />
        : active.isPending ? <SkeletonCards count={3} height={92} />
          : active.isError && !active.data ? <ErrorState message={messageOf(active.error)} onRetry={() => void active.refetch()} />
            : tab === 'WALLET' ? (entries.length ? entries.map((entry) => { const item = walletEntry(entry); return <MoneyRow key={entry.id} title={item.title} detail={item.detail} amount={rupees(item.amount)} out={item.out} date={entry.createdAt} status={entry.status} />; }) : <EmptyState icon={Receipt} title="No wallet activity yet" message="Money you add, use for campaigns or withdraw appears here." />)
              : funding.length ? funding.map((payment) => <MoneyRow key={payment.id} title={payment.campaignTitle || 'Campaign'} detail="Campaign funding" amount={rupees(Number(payment.amount))} out date={payment.createdAt} status={payment.status} problem={payment.failureReason} />)
                : <EmptyState icon={Receipt} title="No campaign payments yet" message="Payments you make for a campaign appear here." />}
      <CheckoutSheet request={checkout} onClose={() => { setCheckout(null); void refresh(); }} onPaid={refresh} />
      <WithdrawSheet open={withdrawing} onClose={() => setWithdrawing(false)} balance={balance} creator={false} savedUpi={wallet.data?.savedUpiIds} savedBanks={wallet.data?.savedBankAccounts} onDone={refresh} />
    </Screen>
  );
}
