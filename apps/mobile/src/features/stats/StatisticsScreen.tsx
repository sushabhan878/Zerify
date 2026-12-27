import React, { useMemo, useState } from 'react';
import { Eye, Heart, Link2, Mail, Megaphone, TrendingUp, Users, Wallet } from 'lucide-react-native';
import { router } from 'expo-router';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { DeliverableService } from '@/services/deliverable.service';
import { OfferService } from '@/services/offer.service';
import { SocialService } from '@/services/social.service';
import { space } from '@/theme';
import { Card, EmptyState, ErrorState, KpiGrid, PlatformIcon, Row, Screen, SectionTitle, SkeletonCards, Stack, StatCell, Tabs, Text, platformName, type Kpi } from '@/ui';
import { compactNumber, plural } from '@/utils/text';
import { ProfileBanner } from '../onboarding/SetupChecklist';
import { useWelcome } from '../onboarding/useWelcome';
import { AudienceCard } from './AudienceCard';
import { GrowthCard } from './GrowthCard';
import { averageEngagement, measured } from './stats';

const show = (value: number | null) => (value === null ? '—' : compactNumber(value));

export function StatisticsScreen() {
  useWelcome();
  const { convert, format } = useCurrency();
  const [platform, setPlatform] = useState('ALL');
  const accounts = useApi(['social-accounts'], SocialService.accounts);
  const offers = useApi(['my-offers'], OfferService.getMyOffers);
  const work = useApi(['my-collaborations'], DeliverableService.getMyCollaborations);
  const connected = useMemo(() => (accounts.data ?? []).filter((account) => account.status === 'CONNECTED').sort((a, b) => b.followerCount - a.followerCount), [accounts.data]);
  const platforms = [...new Set(connected.map((account) => account.platform))];
  const shown = platform === 'ALL' || !platforms.includes(platform) ? connected : connected.filter((account) => account.platform === platform);
  const engagement = averageEngagement(shown);
  const reach = measured(shown, 'reach');
  const deals = (work.data ?? []).filter((item) => item.status !== 'PARTICIPANT_CANCELLED');
  const active = deals.filter((item) => item.status !== 'PARTICIPANT_COMPLETED').length;
  const pending = (offers.data ?? []).filter((offer) => offer.status === 'PENDING').length;

  const social: Kpi[] = [
    { label: 'Total followers', value: compactNumber(shown.reduce((sum, account) => sum + account.followerCount, 0)), hint: plural(shown.length, 'account'), icon: Users, tone: 'purple' },
    { label: 'Engagement rate', value: engagement === null ? '—' : `${engagement.toFixed(1)}%`, hint: shown.length > 1 ? 'Average of your accounts' : undefined, icon: TrendingUp, tone: 'pink' },
    { label: 'Reach', value: show(reach), hint: reach === null ? 'Not reported yet' : 'Latest sync', icon: Eye, tone: 'blue' },
  ];
  const business: Kpi[] = [
    { label: 'Agreed earnings', value: format(deals.reduce((sum, item) => sum + convert(Number(item.agreedAmount) || 0, item.agreedCurrency), 0)), hint: plural(deals.length, 'collaboration'), icon: Wallet, tone: 'emerald' },
    { label: 'Active campaigns', value: String(active), hint: active ? 'In progress' : 'None right now', icon: Megaphone, tone: 'amber' },
    { label: 'Invitations', value: String(offers.data?.length ?? 0), hint: pending ? `${pending} not decided yet` : 'All answered', icon: Mail, tone: 'cyan' },
  ];
  const loading = accounts.isPending || offers.isPending || work.isPending;

  return (
    <Screen title="Your" highlight="Statistics" subtitle="Audience, reach and earnings" onRefresh={() => Promise.all([accounts.refetch(), offers.refetch(), work.refetch()])}>
      <ProfileBanner />
      {platforms.length > 1 ? <Tabs items={[{ value: 'ALL', label: 'All' }, ...platforms.map((value) => ({ value, label: platformName(value) }))]} value={platforms.includes(platform) ? platform : 'ALL'} onChange={setPlatform} /> : null}
      <KpiGrid items={[social[0], social[1], social[2], ...business]} loading={loading} />
      {accounts.isPending ? <SkeletonCards count={2} height={300} />
        : accounts.isError && !accounts.data ? <ErrorState message={messageOf(accounts.error)} onRetry={() => void accounts.refetch()} />
          : !connected.length ? <EmptyState icon={Link2} title="Connect your social accounts" message="Your followers, reach and audience appear here once an account is connected." action={{ title: 'Connect an account', onPress: () => router.navigate({ pathname: '/settings', params: { tab: 'social' } }) }} />
            : (
              <>
                <GrowthCard key={shown[0].id} account={shown[0]} />
                <Card>
                  <SectionTitle icon={Heart} title="Engagement" subtitle="Totals from the latest sync" />
                  <Row gap={space.sm}><StatCell label="Likes" value={show(measured(shown, 'likes'))} /><StatCell label="Comments" value={show(measured(shown, 'comments'))} /></Row>
                  <Row gap={space.sm}><StatCell label="Shares" value={show(measured(shown, 'shares'))} /><StatCell label="Saves" value={show(measured(shown, 'saves'))} /></Row>
                </Card>
                <AudienceCard accounts={shown} />
                <Card>
                  <SectionTitle icon={Link2} title="Connected accounts" />
                  {shown.map((account) => (
                    <Row key={account.id} gap={space.md} style={{ minHeight: 40 }}>
                      <PlatformIcon platform={account.platform} size={26} />
                      <Stack gap={1} style={{ flex: 1, minWidth: 0 }}><Text size={13.5} weight="bold" lines={1}>{account.handle || account.username}</Text><Text size={12} color="muted">{platformName(account.platform)}</Text></Stack>
                      <Stack gap={1} style={{ alignItems: 'flex-end' }}><Text size={13.5} weight="extrabold">{compactNumber(account.followerCount)}</Text><Text size={12} color="muted">{`${account.engagementRate || 0}% engaged`}</Text></Stack>
                    </Row>
                  ))}
                </Card>
              </>
            )}
    </Screen>
  );
}
