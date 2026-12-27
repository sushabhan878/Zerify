import React, { useMemo, useState } from 'react';
import { Inbox, Repeat2, Star, Wallet } from 'lucide-react-native';
import { useCurrency } from '@/contexts/CurrencyContext';
import { messageOf } from '@/services/api';
import { ErrorState, KpiGrid, Row, Screen, SearchInput, Select, SkeletonCards } from '@/ui';
import { applicantOf, isInvite, pitchState } from './applicant';
import { useBrandApplications } from './brandData';
import { PitchList } from './PitchList';

/** Every pitch across the brand's campaigns, opened on the shortlisted ones. */
export function ShortlistsScreen() {
  const { convert, format } = useCurrency();
  const [search, setSearch] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const query = useBrandApplications();
  const pitches = useMemo(() => (query.data ?? []).filter((item) => !isInvite(item)), [query.data]);
  const campaigns = useMemo(() => [...new Map(pitches.map((item) => [item.campaignId, (item.campaign?.title || 'Campaign') as string]))].map(([value, label]) => ({ value, label })), [pitches]);
  const term = search.trim().toLowerCase();
  const shown = pitches.filter((item) => {
    const creator = applicantOf(item);
    return (!campaignId || item.campaignId === campaignId) && `${creator.name} ${creator.handle} ${creator.niches.join(' ')} ${item.campaign?.title}`.toLowerCase().includes(term);
  });
  const states = shown.map((item) => ({ item, state: pitchState(item) }));
  const shortlisted = states.filter(({ state }) => state.tab === 'SHORTLISTED');
  const priced = shortlisted.map(({ item }) => convert(Number(item.proposedAmount) || 0, item.proposedCurrency)).filter((value) => value > 0);
  return (
    <Screen title="Pitches &" highlight="Shortlists" subtitle="Creators who applied to your campaigns" onRefresh={() => query.refetch()}>
      <KpiGrid
        loading={query.isPending}
        items={[
          { label: 'Shortlisted', value: String(shortlisted.length), hint: 'Ready for an offer', icon: Star, tone: 'purple' },
          { label: 'To review', value: String(states.filter(({ state }) => state.tab === 'NEW').length), hint: 'Waiting for you', icon: Inbox, tone: 'amber' },
          { label: 'Counter offers', value: String(states.filter(({ state }) => state.countered).length), hint: 'From creators', icon: Repeat2, tone: 'pink' },
          { label: 'Average quote', value: priced.length ? format(priced.reduce((sum, value) => sum + value, 0) / priced.length) : '—', hint: 'Shortlisted', icon: Wallet, tone: 'emerald' },
        ]}
      />
      <Row><SearchInput value={search} onChangeText={setSearch} placeholder="Search creator, niche, campaign" /></Row>
      <Select options={[{ value: '', label: 'All campaigns' }, ...campaigns]} value={campaignId} placeholder="All campaigns" onChange={setCampaignId} />
      {query.isPending ? <SkeletonCards count={2} height={290} />
        : query.isError && !query.data ? <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} />
          : <PitchList applications={shown} showCampaign empty={pitches.length ? { title: 'No matches', message: 'Try another search or campaign.' } : { title: 'No pitches yet', message: 'When creators apply to your campaigns, you can shortlist them here.' }} />}
    </Screen>
  );
}
