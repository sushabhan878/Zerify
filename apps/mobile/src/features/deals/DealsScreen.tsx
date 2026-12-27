import React, { useMemo, useState } from 'react';
import { ClipboardCheck, Handshake, Users, Wallet } from 'lucide-react-native';
import { router } from 'expo-router';
import { useCurrency } from '@/contexts/CurrencyContext';
import { messageOf } from '@/services/api';
import { EmptyState, ErrorState, KpiGrid, Row, Screen, SearchInput, Select, SkeletonCards, Tabs } from '@/ui';
import { useBrandDeals } from '../manage/brandData';
import { dealOf, type DealTab } from '../manage/deal';
import { DealCard } from '../manage/DealCard';

const TABS: { value: DealTab; label: string }[] = [{ value: 'ACTIVE', label: 'Active' }, { value: 'COMPLETED', label: 'Completed' }, { value: 'CANCELLED', label: 'Cancelled' }, { value: 'ALL', label: 'All' }];

export function DealsScreen() {
  const { convert, format } = useCurrency();
  const [tab, setTab] = useState<DealTab>('ACTIVE');
  const [search, setSearch] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const query = useBrandDeals();
  const deals = useMemo(() => (query.data ?? []).map((participant) => ({ participant, deal: dealOf(participant) })), [query.data]);
  const campaigns = useMemo(() => [...new Map(deals.map(({ participant }) => [participant.campaignId as string, (participant.campaign?.title || 'Campaign') as string]))].map(([value, label]) => ({ value, label })), [deals]);
  const inThisTab = deals.filter(({ deal }) => tab === 'ALL' || deal.tab === tab);
  const term = search.trim().toLowerCase();
  const shown = inThisTab.filter(({ participant, deal }) => (!campaignId || participant.campaignId === campaignId) && `${deal.name} ${deal.handle} ${participant.campaign?.title}`.toLowerCase().includes(term));
  const value = inThisTab.reduce((sum, { participant }) => sum + convert(Number(participant.agreedAmount) || 0, participant.agreedCurrency), 0);
  const waiting = deals.reduce((sum, { deal }) => sum + (deal.tab === 'ACTIVE' ? deal.waiting : 0), 0);
  const reset = () => { setTab('ALL'); setSearch(''); setCampaignId(''); };
  return (
    <Screen title="Active" highlight="Deals" subtitle="Creators you have hired and their work" onRefresh={() => query.refetch()}>
      <KpiGrid
        loading={query.isPending}
        items={[
          { label: 'Deals', value: String(inThisTab.length), hint: 'In this tab', icon: Handshake, tone: 'purple' },
          { label: 'Deal value', value: format(value), hint: 'Agreed fees', icon: Wallet, tone: 'emerald' },
          { label: 'To review', value: String(waiting), hint: 'Waiting for you', icon: ClipboardCheck, tone: 'amber' },
          { label: 'Creators', value: String(new Set(inThisTab.map(({ deal }) => deal.profileId)).size), hint: 'Different people', icon: Users, tone: 'blue' },
        ]}
      />
      <Tabs items={TABS.map((item) => ({ ...item, count: deals.filter(({ deal }) => item.value === 'ALL' || deal.tab === item.value).length }))} value={tab} onChange={setTab} />
      <Row><SearchInput value={search} onChangeText={setSearch} placeholder="Search creator or campaign" /></Row>
      <Select options={[{ value: '', label: 'All campaigns' }, ...campaigns]} value={campaignId} placeholder="All campaigns" onChange={setCampaignId} />
      {query.isPending ? <SkeletonCards count={2} height={235} />
        : query.isError && !query.data ? <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} />
          : !deals.length ? <EmptyState icon={Handshake} title="No deals yet" message="A deal starts when a creator accepts your offer." action={{ title: 'Find creators', onPress: () => router.navigate('/creators') }} />
            : !shown.length ? <EmptyState icon={Handshake} title="Nothing here" message="No deals match this tab or search." action={{ title: 'Show all', onPress: reset }} />
              : shown.map(({ participant }) => <DealCard key={participant.id} participant={participant} showCampaign />)}
    </Screen>
  );
}
