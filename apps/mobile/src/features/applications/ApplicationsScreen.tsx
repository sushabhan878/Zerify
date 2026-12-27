import React, { useMemo, useState } from 'react';
import { FileText, Gauge, Send, TrendingUp, Wallet } from 'lucide-react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useOpenChat } from '@/hooks/useOpenChat';
import { messageOf } from '@/services/api';
import { ApplicationService } from '@/services/application.service';
import { EmptyState, ErrorState, KpiGrid, Row, Screen, SearchInput, SkeletonCards, Tabs, useConfirm, useToast } from '@/ui';
import { useMyApplications } from '../discover/useAppliedIds';
import { ApplicationCard } from './ApplicationCard';
import { groupOf, type ApplicationTab } from './application';

const TABS: { value: ApplicationTab; label: string }[] = [
  { value: 'ALL', label: 'All pitches' }, { value: 'COUNTER', label: 'Counter offers' }, { value: 'OFFERS', label: 'Offers' },
  { value: 'SHORTLISTED', label: 'Shortlisted' }, { value: 'REVIEW', label: 'Under review' }, { value: 'CLOSED', label: 'Closed' },
];

export function ApplicationsScreen() {
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const chat = useOpenChat();
  const { convert, format } = useCurrency();
  const [tab, setTab] = useState<ApplicationTab>('ALL');
  const [search, setSearch] = useState('');
  const query = useMyApplications();
  const applications = useMemo(() => query.data ?? [], [query.data]);
  const inThisTab = applications.filter((item) => tab === 'ALL' || groupOf(item) === tab);
  const term = search.trim().toLowerCase();
  const shown = inThisTab.filter(({ campaign }) => !term || `${campaign?.title} ${campaign?.brandProfile?.companyName} ${campaign?.industry}`.toLowerCase().includes(term));

  const withdraw = useMutation({
    mutationFn: (id: string) => ApplicationService.withdrawApplication(id),
    onSuccess: () => toast.success('Application withdrawn'),
    onError: (error) => toast.error(messageOf(error)),
    onSettled: () => Promise.all([queryClient.invalidateQueries({ queryKey: ['my-applications'] }), queryClient.invalidateQueries({ queryKey: ['conversations'] })]),
  });
  const askWithdraw = async (id: string, title: string) => {
    if (await confirm({ title: 'Withdraw this application?', message: `The brand will no longer consider your pitch for “${title}”. You can apply again while applications are open.`, confirmLabel: 'Withdraw', danger: true })) withdraw.mutate(id);
  };
  const total = inThisTab.reduce((sum, item) => sum + convert(Number(item.proposedAmount) || 0, item.proposedCurrency), 0);
  const progressed = applications.filter((item) => ['SHORTLISTED', 'OFFERS', 'COUNTER'].includes(groupOf(item))).length;

  return (
    <Screen title="My" highlight="Applications" subtitle="Track every pitch you have sent" onRefresh={() => query.refetch()}>
      <KpiGrid
        loading={query.isPending}
        items={[
          { label: 'Pitches', value: String(inThisTab.length), hint: 'In this tab', icon: Send, tone: 'purple' },
          { label: 'Proposed value', value: format(total), hint: 'In this tab', icon: Wallet, tone: 'emerald' },
          { label: 'Average fee', value: format(inThisTab.length ? total / inThisTab.length : 0), icon: Gauge, tone: 'blue' },
          { label: 'Progress rate', value: applications.length ? `${Math.round((progressed / applications.length) * 100)}%` : '—', hint: `${progressed} of ${applications.length} moved on`, icon: TrendingUp, tone: 'pink' },
        ]}
      />
      <Tabs items={TABS.map((item) => ({ ...item, count: applications.filter((entry) => item.value === 'ALL' || groupOf(entry) === item.value).length }))} value={tab} onChange={setTab} />
      <Row><SearchInput value={search} onChangeText={setSearch} placeholder="Search brand or campaign" /></Row>
      {query.isPending ? <SkeletonCards count={2} height={270} />
        : query.isError && !query.data ? <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} />
          : !applications.length ? <EmptyState icon={FileText} title="No pitches yet" message="Browse open campaigns and send your first pitch." action={{ title: 'Discover campaigns', onPress: () => router.navigate('/discover') }} />
            : !shown.length ? <EmptyState icon={FileText} title="Nothing here" message="No pitches match this tab or search." action={{ title: 'Show all pitches', onPress: () => { setTab('ALL'); setSearch(''); } }} />
              : shown.map((item) => (
                <ApplicationCard key={item.id} application={item} withdrawing={withdraw.isPending && withdraw.variables === item.id} onWithdraw={() => void askWithdraw(item.id, item.campaign?.title || 'this campaign')} messaging={chat.pendingKey === item.id} onMessage={() => chat.open(item.campaign?.brandProfile?.userId, item.campaignId, item.id)} />
              ))}
    </Screen>
  );
}
