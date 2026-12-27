import React, { useMemo, useState } from 'react';
import { CheckCheck, Eye, Lock, Pause, Pencil, Play, Rocket, Trash2, Users } from 'lucide-react-native';
import { router } from 'expo-router';
import { View } from 'react-native';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { ReviewService } from '@/services/review.service';
import { space, useTheme } from '@/theme';
import { Button, Card, EmptyState, ErrorState, Notice, Row, Screen, SkeletonCards, StackHeader, Tabs } from '@/ui';
import { campaignStatus, closedReason } from '../campaigns/campaign';
import { ReviewSheet, type ReviewTarget } from '../reviews/ReviewSheet';
import { canReview } from '../workspace/collaboration';
import { isInvite } from './applicant';
import { useBrandRefresh, useManagedCampaign } from './brandData';
import { CampaignSummary } from './CampaignSummary';
import { dealOf } from './deal';
import { DealCard } from './DealCard';
import { PitchList } from './PitchList';
import { SentOffers } from './SentOffers';
import { StartCampaignCard } from './StartCampaignCard';
import { canComplete, canEdit, isLive, useCampaignActions } from './useCampaignActions';

type Tab = 'pitches' | 'offers' | 'work';

export function ManageScreen({ id, initialTab }: { id: string; initialTab?: string }) {
  const { colors } = useTheme();
  const refresh = useBrandRefresh();
  const [tab, setTab] = useState<Tab>(initialTab === 'work' || initialTab === 'offers' ? initialTab : 'pitches');
  const [review, setReview] = useState<ReviewTarget | null>(null);
  const { campaign: query, applications, offers, participants } = useManagedCampaign(id);
  const campaign = query.data?.id === id ? query.data : undefined;
  const { pending, ask } = useCampaignActions(campaign, () => router.dismissTo('/campaigns'));
  const pitches = useMemo(() => (applications.data ?? []).filter((item) => !isInvite(item)), [applications.data]);
  const people = participants.data ?? [];
  const reviewable = campaign ? people.filter((item) => canReview({ ...item, campaign })) : [];
  const reviews = useApi(['review-status', id], () => ReviewService.getReviewStatus(id), { enabled: reviewable.length > 0 });
  const waiting = new Set(reviews.data ? reviewable.filter((item) => !reviews.data?.reviewedInfluencerIds.includes(item.influencerProfileId)).map((item) => item.id) : []);
  const active = { pitches: applications, offers, work: participants }[tab];
  const live = !!campaign && isLive(campaign);

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <StackHeader title="Manage campaign" subtitle={campaign?.title || ' '} />
      <Screen onRefresh={refresh}>
        {!campaign ? (query.isError ? <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} /> : <SkeletonCards count={2} height={340} />) : (
          <>
            {campaign.status === 'DELETED' ? <Notice tone="rose">This campaign was deleted. Its applications and collaborations are kept for your records.</Notice> : null}
            <Card pill={campaignStatus(campaign.status)}>
              <CampaignSummary full campaign={campaign} hired={people.filter((item) => item.status !== 'PARTICIPANT_CANCELLED').length} pitches={pitches.length} />
              {campaign.status === 'DRAFT' ? <Button size="lg" icon={Rocket} title="Publish campaign" loading={pending === 'publish'} onPress={() => void ask('publish')} /> : null}
              {canComplete(campaign, people) ? <Button size="lg" variant="success" icon={CheckCheck} title="Complete campaign" loading={pending === 'complete'} onPress={() => void ask('complete')} /> : null}
              <Row gap={space.sm}>
                {canEdit(campaign) ? <Button flex variant="outline" icon={Pencil} title="Edit" onPress={() => router.push({ pathname: '/campaign-form', params: { id } })} /> : null}
                <Button flex variant="outline" icon={Eye} title="View brief" onPress={() => router.push(`/campaign/${id}`)} />
              </Row>
              {campaign.status !== 'DELETED' ? (
                <Row wrap gap={4} justify="center">
                  {live ? <Button size="sm" variant="ghost" icon={Pause} title="Pause" loading={pending === 'pause'} onPress={() => void ask('pause')} /> : null}
                  {campaign.status === 'PAUSED' && !people.some((item) => item.status === 'CONFIRMED') ? <Button size="sm" variant="ghost" icon={Play} title="Resume" loading={pending === 'resume'} onPress={() => void ask('resume')} /> : null}
                  {live && !closedReason(campaign) && !(campaign as any).applicationsClosedAt ? <Button size="sm" variant="ghost" icon={Lock} title="Close entry" loading={pending === 'close'} onPress={() => void ask('close')} /> : null}
                  <Button size="sm" variant="ghost" icon={Trash2} title="Delete" loading={pending === 'remove'} onPress={() => void ask('remove')} />
                </Row>
              ) : null}
            </Card>
            <StartCampaignCard campaign={campaign} participants={people} />
            <Tabs<Tab> items={[{ value: 'pitches', label: 'Pitches', count: pitches.length }, { value: 'offers', label: 'Offers', count: offers.data?.length ?? 0 }, { value: 'work', label: 'Creators', count: people.length }]} value={tab} onChange={setTab} />
            {active.isPending ? <SkeletonCards count={2} height={270} />
              : active.isError && !active.data ? <ErrorState message={messageOf(active.error)} onRetry={() => void active.refetch()} />
                : tab === 'pitches' ? <PitchList applications={pitches} offers={offers.data} empty={{ title: 'No pitches yet', message: campaign.status === 'DRAFT' ? 'Publish the campaign so creators can apply.' : 'Pitches from creators appear here. You can also invite creators yourself.' }} />
                  : tab === 'offers' ? <SentOffers offers={offers.data ?? []} onCounters={() => setTab('pitches')} />
                    : people.length ? people.map((item) => <DealCard key={item.id} participant={item} onReview={waiting.has(item.id) ? () => setReview({ campaignId: id, type: 'BRAND_TO_INFLUENCER', name: dealOf(item).name, influencerId: item.influencerProfileId }) : undefined} />)
                      : <EmptyState icon={Users} title="No creators yet" message="Creators appear here once they accept your offer." />}
          </>
        )}
      </Screen>
      <ReviewSheet target={review} onClose={() => setReview(null)} onDone={() => reviews.refetch()} />
    </View>
  );
}
