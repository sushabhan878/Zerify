import React, { useMemo } from 'react';
import { CheckCheck, ChevronRight, Handshake, Inbox, Megaphone, Plus, Trophy, Users, Wallet } from 'lucide-react-native';
import { router } from 'expo-router';
import { Pressable } from 'react-native';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { BrandOverviewService } from '@/services/brand-overview.service';
import { space, useTheme } from '@/theme';
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, IconTile, KpiGrid, Row, Screen, SectionTitle, SkeletonCards, Stack, Text, TextLink } from '@/ui';
import { timeAgo } from '@/utils/dates';
import { plural } from '@/utils/text';
import { campaignStatus } from '../campaigns/campaign';
import { ProfileBanner } from '../onboarding/SetupChecklist';
import { useWelcome } from '../onboarding/useWelcome';
import { useBrandDeals } from '../manage/brandData';
import { releasedFees } from '../workspace/collaboration';
import { ActivityChart } from './ActivityChart';
import { monthlyActivity, recentActivity, summarizeOverview, topCreators } from './overview';

const KINDS = { pitch: { icon: Inbox, tone: 'purple' }, hire: { icon: Handshake, tone: 'emerald' }, campaign: { icon: Megaphone, tone: 'blue' } } as const;

/** One tappable line: something on the left, two lines of text, something on the right. */
function Line({ left, title, detail, right, onPress }: { left: React.ReactNode; title: string; detail: string; right?: React.ReactNode; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52, opacity: pressed ? 0.6 : 1 })}>
      {left}
      <Stack gap={2} style={{ flex: 1, minWidth: 0 }}><Text size={14} weight="bold" lines={2}>{title}</Text><Text size={12.5} color="muted" lines={2}>{detail}</Text></Stack>
      {right ?? <ChevronRight size={17} color={colors.textMuted} />}
    </Pressable>
  );
}

export function OverviewScreen() {
  useWelcome();
  const { convert, format } = useCurrency();
  const query = useApi(['brand', 'overview'], BrandOverviewService.getOverview);
  const deals = useBrandDeals();
  const data = query.data;
  const view = useMemo(() => (data ? { totals: summarizeOverview(data, convert), months: monthlyActivity(data), recent: recentActivity(data), top: topCreators(data), campaigns: data.campaigns.filter((item) => item.status !== 'DELETED').slice(0, 4) } : null), [data, convert]);
  const totals = view?.totals;
  const paid = Math.max(totals?.paid ?? 0, releasedFees(deals.data ?? [], convert));
  return (
    <Screen title="Brand" highlight="Overview" subtitle="How your campaigns are doing" onRefresh={() => Promise.all([query.refetch(), deals.refetch()])}>
      <ProfileBanner />
      <Row gap={space.sm}><Button flex icon={Plus} title="New campaign" onPress={() => router.push('/campaign-form')} /><Button flex variant="outline" icon={Users} title="Find creators" onPress={() => router.navigate('/creators')} /></Row>
      {query.isError && !data ? <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} /> : (
        <>
          <KpiGrid
            loading={!totals || deals.isPending}
            items={[
              { label: 'Live campaigns', value: String(totals?.live ?? 0), hint: totals ? `${plural(totals.hires, 'creator')} hired so far` : undefined, icon: Megaphone, tone: 'purple' },
              { label: 'Paid to creators', value: format(paid), hint: paid ? 'For finished work' : 'Nothing paid yet', icon: Wallet, tone: 'emerald' },
              { label: 'Pitches received', value: String(totals?.pitches ?? 0), hint: totals?.waiting ? `${totals.waiting} to review` : 'All reviewed', icon: Inbox, tone: 'amber' },
              { label: 'Deliverables done', value: String(totals?.done ?? 0), hint: totals ? `of ${totals.deliverables} agreed` : undefined, icon: CheckCheck, tone: 'blue' },
            ]}
          />
          {!view ? <SkeletonCards count={2} height={270} /> : !data?.campaigns.length ? <EmptyState icon={Megaphone} title="Start your first campaign" message="Describe what you need, and creators will send you their pitches." action={{ title: 'Create campaign', onPress: () => router.push('/campaign-form') }} /> : (
            <>
              <ActivityChart months={view.months} />
              <Card>
                <SectionTitle icon={Megaphone} title="Recent campaigns" right={<TextLink title="View all" onPress={() => router.navigate('/campaigns')} />} />
                {view.campaigns.map((campaign) => { const status = campaignStatus(campaign.status); return <Line key={campaign.id} left={<IconTile icon={Megaphone} tone={status.tone} size={38} />} title={campaign.title} detail={`${plural(campaign.applications.length, 'application')} · ${plural(campaign.participants.length, 'creator')}`} right={<Badge size="sm" tone={status.tone}>{status.label}</Badge>} onPress={() => router.push(`/manage/${campaign.id}`)} />; })}
              </Card>
              <Card>
                <SectionTitle title="Latest activity" />
                {view.recent.map((item) => <Line key={`${item.kind}-${item.id}`} left={<IconTile icon={KINDS[item.kind].icon} tone={KINDS[item.kind].tone} size={38} />} title={item.text} detail={item.detail} right={<Text size={11.5} color="muted">{timeAgo(item.at)}</Text>} onPress={() => router.push({ pathname: '/manage/[id]', params: { id: item.campaignId, tab: item.kind === 'hire' ? 'work' : 'pitches' } })} />)}
              </Card>
              {view.top.length ? (
                <Card>
                  <SectionTitle icon={Trophy} title="Top creators" subtitle="By finished deliverables" />
                  {view.top.map((person) => <Line key={person.id} left={<Avatar name={person.name} size={38} />} title={person.name} detail={plural(person.campaigns, 'campaign')} right={<Text size={13} weight="bold">{`${person.done} done`}</Text>} onPress={() => router.push(`/creator/${person.id}`)} />)}
                </Card>
              ) : null}
            </>
          )}
        </>
      )}
    </Screen>
  );
}
