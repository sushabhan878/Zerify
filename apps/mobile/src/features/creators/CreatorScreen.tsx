import React, { useState } from 'react';
import { Bookmark, Briefcase, MessageCircle, Send, Share2, Star, UserX } from 'lucide-react-native';
import { View } from 'react-native';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useOpenChat } from '@/hooks/useOpenChat';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { DirectoryService, type CreatorProfile } from '@/services/directory.service';
import { ReviewService } from '@/services/review.service';
import { space, useTheme } from '@/theme';
import { Avatar, Badge, BottomBar, Button, Card, Divider, EmptyState, ErrorState, IconButton, InfoRow, LinkRow, PlatformIcon, Rating, Row, Screen, SectionTitle, SkeletonCards, Stack, StackHeader, StatCell, Text, platformName } from '@/ui';
import { formatDate } from '@/utils/dates';
import { compactNumber, plural } from '@/utils/text';
import { AudienceCard } from '../stats/AudienceCard';
import { accountsOf, engagementOf, followersOf, nameOf } from './creator';
import { InviteSheet } from './InviteSheet';
import { useSavedCreators } from './useSavedCreators';

function Reviews({ id }: { id: string }) {
  const query = useApi(['creator-reviews', id], () => ReviewService.getInfluencerReviews(id));
  const data = query.data;
  return (
    <Card>
      <SectionTitle icon={Star} title="Brand reviews" subtitle={data?.totalReviews ? `${data.averageRating.toFixed(1)} from ${plural(data.totalReviews, 'review')}` : data ? 'No reviews yet' : ' '} />
      {data?.reviews.slice(0, 5).map((review) => (
        <Stack key={review.id} gap={5}>
          <Divider />
          <Row justify="space-between"><Text size={13.5} weight="bold" lines={1} style={{ flex: 1 }}>{review.brandName || 'Brand'}</Text><Text size={12} color="muted">{formatDate(review.submittedAt)}</Text></Row>
          <Rating value={review.overallRating} size={15} />
          {review.comment ? <Text size={13} color="secondary">{review.comment}</Text> : null}
        </Stack>
      ))}
    </Card>
  );
}

function Details({ creator }: { creator: CreatorProfile }) {
  const { money } = useCurrency();
  const accounts = accountsOf(creator);
  const past = creator.pastDeliverables ?? [];
  return (
    <>
      <Card>
        <Row gap={space.md}>
          <Avatar uri={creator.avatarUrl} name={nameOf(creator)} size={72} ring />
          <Stack gap={3} style={{ flex: 1, minWidth: 0 }}>
            <Text size={21} weight="extrabold" accessibilityRole="header">{nameOf(creator)}</Text>
            <Text size={13} weight="semibold" color="accent" lines={1}>{creator.handle ? `@${creator.handle.replace(/^@/, '')}` : ' '}</Text>
            {creator.location ? <Text size={12.5} color="muted" lines={1}>{creator.location}</Text> : null}
          </Stack>
        </Row>
        <Text size={13.5} color="secondary" style={{ lineHeight: 21 }}>{creator.bio || 'This creator has not added a bio yet.'}</Text>
        {creator.niches?.length ? <Row wrap gap={6}>{creator.niches.map((niche) => <Badge key={niche} tone="purple">{niche}</Badge>)}</Row> : null}
        <Row gap={space.sm}>
          <StatCell label="Followers" value={followersOf(creator) ? compactNumber(followersOf(creator)) : '—'} />
          <StatCell label="Engagement" value={engagementOf(creator) ? `${engagementOf(creator).toFixed(1)}%` : '—'} />
        </Row>
      </Card>
      <Card>
        <SectionTitle icon={Briefcase} title="Working together" />
        <InfoRow label="Starting rate" value={creator.minPricePerReel ? money(creator.minPricePerReel, creator.currency) : 'Ask the creator'} strong />
        <InfoRow label="Replies" value={creator.responseTime || 'Not shared'} />
        <InfoRow label="Languages" value={creator.contentLanguages?.join(', ') || 'Not shared'} />
        <InfoRow label="Product barter" value={creator.availableForBarter ? 'Open to it' : 'Not available'} />
        {creator.collaborationTypes?.length ? <Row wrap gap={6}>{creator.collaborationTypes.map((type) => <Badge key={type} tone="blue">{type}</Badge>)}</Row> : null}
      </Card>
      <Card>
        <SectionTitle icon={Share2} title="Social accounts" />
        {accounts.length ? accounts.map((account) => (
          <Stack key={account.id || account.platform} gap={6}>
            <Row gap={space.md} style={{ minHeight: 44 }}>
              <PlatformIcon platform={account.platform} size={26} />
              <Stack gap={1} style={{ flex: 1, minWidth: 0 }}><Text size={14} weight="bold" lines={1}>{account.handle || account.username || platformName(account.platform)}</Text><Text size={12} color="muted">{account.isVerified ? `${platformName(account.platform)} · Verified` : platformName(account.platform)}</Text></Stack>
              <Stack gap={1} style={{ alignItems: 'flex-end' }}><Text size={15} weight="extrabold">{account.followerCount ? compactNumber(account.followerCount) : '—'}</Text><Text size={12} color="muted">{account.engagementRate ? `${Number(account.engagementRate).toFixed(1)}% eng.` : 'followers'}</Text></Stack>
            </Row>
            <LinkRow url={account.profileUrl} label={`Open on ${platformName(account.platform)}`} />
          </Stack>
        )) : <Text size={13} color="muted">No accounts connected yet.</Text>}
      </Card>
      {accounts.length ? <AudienceCard accounts={accounts} /> : null}
      {past.length ? (
        <Card>
          <SectionTitle title="Past work" />
          {past.map((work, index) => <Stack key={work.id || index} gap={4}>{index ? <Divider /> : null}<Text size={14} weight="bold">{work.title || 'Campaign'}</Text><Text size={12.5} color="muted">{[work.brandName, work.contentType].filter(Boolean).join(' · ')}</Text><LinkRow url={work.contentUrl === 'https://zerify.io' ? null : work.contentUrl} label="View work" /></Stack>)}
        </Card>
      ) : null}
    </>
  );
}

export function CreatorScreen({ id }: { id: string }) {
  const { colors } = useTheme();
  const chat = useOpenChat();
  const saved = useSavedCreators();
  const [invite, setInvite] = useState<CreatorProfile | null>(null);
  const query = useApi(['creators'], DirectoryService.creators);
  const creator = query.data?.find((item) => item.id === id);
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <StackHeader title="Creator" subtitle={creator ? nameOf(creator) : ' '} right={<IconButton icon={Bookmark} active={saved.has(id)} label={saved.has(id) ? 'Remove from saved' : 'Save creator'} onPress={() => saved.toggle(id)} />} />
      <Screen onRefresh={() => query.refetch()} footer={creator ? <BottomBar><Button flex size="lg" variant="outline" icon={MessageCircle} title="Message" loading={!!chat.pendingKey} onPress={() => chat.open(creator.userId, undefined, 'creator')} /><Button flex size="lg" icon={Send} title="Invite" onPress={() => setInvite(creator)} /></BottomBar> : undefined}>
        {creator ? <><Details creator={creator} /><Reviews id={id} /></>
          : query.isPending ? <SkeletonCards count={3} height={220} />
            : query.isError ? <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} />
              : <EmptyState icon={UserX} title="Profile not available" message="This creator is no longer listed." />}
      </Screen>
      <InviteSheet creator={invite} onClose={() => setInvite(null)} />
    </View>
  );
}
