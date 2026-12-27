import React, { useMemo, useState } from 'react';
import { ArrowRight, Megaphone, Pencil, Plus, Rocket } from 'lucide-react-native';
import { router } from 'expo-router';
import { messageOf } from '@/services/api';
import type { CampaignItem } from '@/services/campaign.service';
import { space } from '@/theme';
import { Button, Card, EmptyState, ErrorState, IconButton, Row, Screen, SearchInput, SkeletonCards, Tabs } from '@/ui';
import { campaignStatus } from '../campaigns/campaign';
import { useBrandCampaigns } from './brandData';
import { CampaignSummary, pitchCount } from './CampaignSummary';
import { canEdit, isLive, useCampaignActions } from './useCampaignActions';

type Tab = 'ALL' | 'ACTIVE' | 'DRAFT' | 'PAUSED' | 'ENDED';
const TABS: { value: Tab; label: string }[] = [{ value: 'ALL', label: 'All' }, { value: 'ACTIVE', label: 'Active' }, { value: 'DRAFT', label: 'Drafts' }, { value: 'PAUSED', label: 'Paused' }, { value: 'ENDED', label: 'Ended' }];
const inTab = (campaign: CampaignItem, tab: Tab) => tab === 'ALL' || (tab === 'ACTIVE' ? isLive(campaign) : tab === 'ENDED' ? ['COMPLETED', 'CANCELLED'].includes(campaign.status) : campaign.status === tab);
const create = () => router.push('/campaign-form');

function BrandCampaignCard({ campaign }: { campaign: CampaignItem }) {
  const actions = useCampaignActions(campaign);
  const open = () => router.push(`/manage/${campaign.id}`);
  return (
    <Card pill={campaignStatus(campaign.status)}>
      <CampaignSummary campaign={campaign} hired={campaign._count?.participants ?? 0} pitches={pitchCount(campaign)} />
      <Row gap={space.sm}>
        {canEdit(campaign) ? <IconButton icon={Pencil} size={44} label={`Edit ${campaign.title}`} onPress={() => router.push({ pathname: '/campaign-form', params: { id: campaign.id } })} /> : null}
        {campaign.status === 'DRAFT' ? <Button flex variant="outline" icon={Rocket} title="Publish" loading={actions.pending === 'publish'} onPress={() => void actions.ask('publish')} /> : null}
        <Button flex title="Manage" iconRight={ArrowRight} onPress={open} />
      </Row>
    </Card>
  );
}

export function CampaignsScreen() {
  const [tab, setTab] = useState<Tab>('ALL');
  const [search, setSearch] = useState('');
  const query = useBrandCampaigns();
  const campaigns = useMemo(() => (query.data ?? []).filter((campaign) => campaign.status !== 'DELETED'), [query.data]);
  const term = search.trim().toLowerCase();
  const shown = campaigns.filter((campaign) => inTab(campaign, tab) && `${campaign.title} ${campaign.industry}`.toLowerCase().includes(term));
  return (
    <Screen title="My" highlight="Campaigns" subtitle="Hire creators and manage their work" onRefresh={() => query.refetch()}>
      <Button size="lg" icon={Plus} title="Create campaign" onPress={create} />
      <Tabs items={TABS.map((item) => ({ ...item, count: campaigns.filter((campaign) => inTab(campaign, item.value)).length }))} value={tab} onChange={setTab} />
      <Row><SearchInput value={search} onChangeText={setSearch} placeholder="Search your campaigns" /></Row>
      {query.isPending ? <SkeletonCards count={2} height={330} />
        : query.isError && !query.data ? <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} />
          : !campaigns.length ? <EmptyState icon={Megaphone} title="No campaigns yet" message="Create your first campaign to receive pitches from creators." action={{ title: 'Create campaign', onPress: create }} />
            : !shown.length ? <EmptyState icon={Megaphone} title="Nothing here" message="No campaigns match this tab or search." action={{ title: 'Show all', onPress: () => { setTab('ALL'); setSearch(''); } }} />
              : shown.map((campaign) => <BrandCampaignCard key={campaign.id} campaign={campaign} />)}
    </Screen>
  );
}
