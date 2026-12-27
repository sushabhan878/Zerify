import React, { useMemo, useState } from 'react';
import { BadgeCheck, Gauge, Mail, TrendingUp, Wallet } from 'lucide-react-native';
import { router } from 'expo-router';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useOpenChat } from '@/hooks/useOpenChat';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { OfferService, type CampaignOfferItem } from '@/services/offer.service';
import { EmptyState, ErrorState, KpiGrid, Row, Screen, SearchInput, SkeletonCards, Tabs } from '@/ui';
import { CounterSheet } from './CounterSheet';
import { OfferCard } from './OfferCard';
import { OfferSheet } from './OfferSheet';
import { inTab, type OfferTab } from './offer';
import { useOfferActions } from './useOfferActions';

const TABS: { value: OfferTab; label: string }[] = [{ value: 'PENDING', label: 'Pending' }, { value: 'ACCEPTED', label: 'Accepted' }, { value: 'CLOSED', label: 'Closed' }, { value: 'ALL', label: 'All' }];

export function InvitationsScreen() {
  const { convert, format } = useCurrency();
  const [tab, setTab] = useState<OfferTab>('PENDING');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [counterFor, setCounterFor] = useState<CampaignOfferItem | null>(null);
  const query = useApi(['my-offers'], OfferService.getMyOffers);
  const actions = useOfferActions(() => setOpenId(null));
  const chat = useOpenChat();
  const offers = useMemo(() => query.data ?? [], [query.data]);
  const inThisTab = useMemo(() => offers.filter((offer) => inTab(offer, tab)), [offers, tab]);
  const term = search.trim().toLowerCase();
  const shown = inThisTab.filter(({ application }) => !term || `${application?.campaign?.title} ${application?.campaign?.brandProfile?.companyName}`.toLowerCase().includes(term));

  const values = inThisTab.map((offer) => convert(Number(offer.compensationAmount) || 0, offer.compensationCurrency));
  const total = values.reduce((sum, value) => sum + value, 0);
  const accepted = offers.filter((offer) => offer.status === 'ACCEPTED').length;
  const message = (offer: CampaignOfferItem) => chat.open(offer.application?.campaign?.brandProfile?.userId, offer.campaignId, offer.id);
  const openOffer = offers.find((offer) => offer.id === openId) ?? null;

  return (
    <Screen title="Campaign" highlight="Invitations" subtitle="Direct offers from brands" onRefresh={() => query.refetch()}>
      <KpiGrid
        loading={query.isPending}
        items={[
          { label: tab === 'ALL' ? 'Total offers' : `${TABS.find((item) => item.value === tab)?.label} offers`, value: String(inThisTab.length), hint: tab === 'PENDING' && inThisTab.length ? 'Not decided yet' : undefined, icon: Mail, tone: 'purple' },
          { label: 'Combined value', value: format(total), hint: 'In this tab', icon: Wallet, tone: 'emerald' },
          { label: 'Average offer', value: format(values.length ? total / values.length : 0), icon: Gauge, tone: 'blue' },
          { label: 'Acceptance rate', value: offers.length ? `${Math.round((accepted / offers.length) * 100)}%` : '—', hint: `${accepted} of ${offers.length} accepted`, icon: tab === 'ACCEPTED' ? BadgeCheck : TrendingUp, tone: 'pink' },
        ]}
      />
      <Tabs items={TABS.map((item) => ({ ...item, count: offers.filter((offer) => inTab(offer, item.value)).length }))} value={tab} onChange={setTab} />
      <Row><SearchInput value={search} onChangeText={setSearch} placeholder="Search brand or campaign" /></Row>
      {query.isPending ? <SkeletonCards count={2} height={290} />
        : query.isError && !query.data ? <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} />
          : !offers.length ? <EmptyState icon={Mail} title="No offers yet" message="When a brand invites you or accepts your pitch, the offer appears here." action={{ title: 'Explore campaigns', onPress: () => router.navigate('/discover') }} />
            : !shown.length ? <EmptyState icon={Mail} title="Nothing here" message="No offers match this tab or search." action={{ title: 'Show all offers', onPress: () => { setTab('ALL'); setSearch(''); } }} />
              : shown.map((offer) => <OfferCard key={offer.id} offer={offer} actions={actions} onOpen={() => setOpenId(offer.id)} onCounter={() => setCounterFor(offer)} onMessage={() => message(offer)} messaging={chat.pendingKey === offer.id} />)}
      <OfferSheet offer={openOffer} actions={actions} onClose={() => setOpenId(null)} onCounter={() => { setCounterFor(openOffer); setOpenId(null); }} onMessage={() => { if (openOffer) message(openOffer); }} />
      <CounterSheet offer={counterFor} recipient={counterFor?.application?.campaign?.brandProfile?.companyName || 'the brand'} onClose={() => setCounterFor(null)} onSent={actions.refresh} />
    </Screen>
  );
}
