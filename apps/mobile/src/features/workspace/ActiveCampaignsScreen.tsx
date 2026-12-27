import React, { useMemo, useState } from 'react';
import { ArrowRight, CalendarClock, CheckCheck, Gauge, Megaphone, Star, Wallet } from 'lucide-react-native';
import { useQueries } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { DeliverableService } from '@/services/deliverable.service';
import { ReviewService } from '@/services/review.service';
import { space, useTheme } from '@/theme';
import { Avatar, Button, Card, EmptyState, ErrorState, KpiGrid, Label, ProgressBar, Row, Screen, SearchInput, SkeletonCards, Stack, Tabs, Text } from '@/ui';
import { formatDate } from '@/utils/dates';
import { humanize } from '@/utils/text';
import { ReviewSheet, type ReviewTarget } from '../reviews/ReviewSheet';
import { STAGE_STYLE, canReview, summarize, type Stage } from './collaboration';

type Tab = 'ALL' | Exclude<Stage, 'ENDED'>;
const TABS: { value: Tab; label: string }[] = [{ value: 'ALL', label: 'All' }, { value: 'PRODUCTION', label: 'In production' }, { value: 'REVIEW', label: 'In review' }, { value: 'PUBLISH', label: 'Ready to publish' }, { value: 'COMPLETED', label: 'Completed' }];

function CollaborationCard({ item, onReview }: { item: any; onReview?: () => void }) {
  const { colors } = useTheme();
  const { money } = useCurrency();
  const info = summarize(item);
  const { campaign = {} } = item;
  return (
    <Card pill={STAGE_STYLE[info.stage]}>
      <Row gap={space.md}>
        <Avatar square uri={campaign.brandProfile?.logoUrl} name={campaign.brandProfile?.companyName} size={44} />
        <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
          <Text size={12} weight="semibold" color="accent" lines={1}>{campaign.brandProfile?.companyName || 'Brand'}</Text>
          <Text size={15.5} weight="extrabold" lines={2}>{campaign.title || 'Collaboration'}</Text>
        </Stack>
      </Row>
      <Row justify="space-between" align="flex-end" gap={space.md}>
        <Stack gap={3} style={{ flex: 1, minWidth: 0 }}><Label color="accent">Agreed value</Label><Text size={20} weight="extrabold" lines={1} adjustsFontSizeToFit>{money(item.agreedAmount, item.agreedCurrency)}</Text></Stack>
        <Stack gap={3} style={{ alignItems: 'flex-end' }}><Label>{info.stage === 'COMPLETED' ? 'Ended' : 'Next deadline'}</Label><Text size={13} weight="bold" color={info.overdue ? 'danger' : 'primary'}>{formatDate(info.stage === 'COMPLETED' ? item.completedAt || info.deadline : info.deadline)}</Text></Stack>
      </Row>
      <Stack gap={6}>
        <Row justify="space-between"><Text size={12} color="muted">{`${info.done} of ${info.total} deliverables done`}</Text><Text size={12} weight="bold">{`${info.percent}%`}</Text></Row>
        <ProgressBar value={info.percent} tone={info.percent === 100 ? 'emerald' : 'purple'} />
      </Stack>
      <Row gap={6} align="flex-start"><CalendarClock size={14} color={colors.textMuted} style={{ marginTop: 2 }} /><Text size={12.5} color="muted" style={{ flex: 1 }}>{info.action.message.replace('⚠ ', '')}</Text></Row>
      <Row gap={space.sm}>
        {onReview ? <Button flex variant="soft" tone="amber" icon={Star} title="Review" onPress={onReview} /> : null}
        <Button flex title={humanize(info.action.label).replace('published url', 'live link').replace('View payment', 'Payment')} iconRight={ArrowRight} onPress={() => router.push(`/workspace/${item.id}`)} />
      </Row>
    </Card>
  );
}

export function ActiveCampaignsScreen() {
  const { convert, format } = useCurrency();
  const [tab, setTab] = useState<Tab>('ALL');
  const [search, setSearch] = useState('');
  const [review, setReview] = useState<ReviewTarget | null>(null);
  const query = useApi(['my-collaborations'], DeliverableService.getMyCollaborations);
  const items = useMemo(() => query.data ?? [], [query.data]);
  const reviewable = useMemo(() => [...new Set(items.filter(canReview).map((item) => item.campaignId as string))], [items]);
  const statuses = useQueries({ queries: reviewable.map((id) => ({ queryKey: ['review-status', id], queryFn: () => ReviewService.getReviewStatus(id) })) });
  const waiting = new Set(reviewable.filter((_, index) => statuses[index].data && !statuses[index].data!.hasInfluencerReview));

  const rows = items.map((item) => ({ item, info: summarize(item) }));
  const inThisTab = rows.filter(({ info }) => tab === 'ALL' || info.stage === tab);
  const term = search.trim().toLowerCase();
  const shown = inThisTab.filter(({ item }) => `${item.campaign?.title} ${item.campaign?.brandProfile?.companyName} ${item.campaign?.industry}`.toLowerCase().includes(term));
  const value = inThisTab.reduce((sum, { item }) => sum + convert(Number(item.agreedAmount) || 0, item.agreedCurrency), 0);
  const done = inThisTab.reduce((sum, { info }) => sum + info.done, 0);
  const total = inThisTab.reduce((sum, { info }) => sum + info.total, 0);

  return (
    <Screen title="Active" highlight="Campaigns" subtitle="Your work with brands" onRefresh={() => Promise.all([query.refetch(), ...statuses.map((status) => status.refetch())])}>
      <KpiGrid
        loading={query.isPending}
        items={[
          { label: 'Collaborations', value: String(inThisTab.length), hint: 'In this tab', icon: Megaphone, tone: 'purple' },
          { label: 'Contract value', value: format(value), hint: 'Agreed with brands', icon: Wallet, tone: 'emerald' },
          { label: 'Deliverables', value: `${done}/${total}`, hint: 'Completed', icon: CheckCheck, tone: 'blue' },
          { label: 'Average deal', value: format(inThisTab.length ? value / inThisTab.length : 0), icon: Gauge, tone: 'pink' },
        ]}
      />
      <Tabs items={TABS.map((entry) => ({ ...entry, count: rows.filter(({ info }) => entry.value === 'ALL' || info.stage === entry.value).length }))} value={tab} onChange={setTab} />
      <Row><SearchInput value={search} onChangeText={setSearch} placeholder="Search brand or campaign" /></Row>
      {query.isPending ? <SkeletonCards count={2} height={290} />
        : query.isError && !query.data ? <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} />
          : !items.length ? <EmptyState icon={Megaphone} title="No collaborations yet" message="Apply to a campaign or accept an invitation to start working with a brand." action={{ title: 'Discover campaigns', onPress: () => router.navigate('/discover') }} />
            : !shown.length ? <EmptyState icon={Megaphone} title="Nothing here" message="No campaigns match this tab or search." action={{ title: 'Show all', onPress: () => { setTab('ALL'); setSearch(''); } }} />
              : shown.map(({ item }) => <CollaborationCard key={item.id} item={item} onReview={waiting.has(item.campaignId) && canReview(item) ? () => setReview({ campaignId: item.campaignId, type: 'INFLUENCER_TO_BRAND', name: item.campaign?.brandProfile?.companyName || 'the brand' }) : undefined} />)}
      <ReviewSheet target={review} onClose={() => setReview(null)} onDone={() => Promise.all(statuses.map((status) => status.refetch()))} />
    </Screen>
  );
}
