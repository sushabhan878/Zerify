import React, { useMemo, useState } from 'react';
import { CheckCheck, MessageCircle, Star } from 'lucide-react-native';
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useOpenChat } from '@/hooks/useOpenChat';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { DeliverableService } from '@/services/deliverable.service';
import { ReviewService } from '@/services/review.service';
import { space, useTheme } from '@/theme';
import { Avatar, Button, Card, EmptyState, ErrorState, IconButton, Label, ProgressBar, Row, Screen, SectionTitle, SkeletonCards, Stack, StackHeader, Text, useConfirm, useToast } from '@/ui';
import { formatDate } from '@/utils/dates';
import { ReviewSheet, type ReviewTarget } from '../reviews/ReviewSheet';
import { canReview, sortDeliverables } from '../workspace/collaboration';
import { DeliverableCard } from '../workspace/DeliverableCard';
import { PaymentCard } from '../workspace/WorkspaceScreen';
import { useBrandRefresh } from './brandData';
import { dealOf } from './deal';
import { ReviewActions } from './ReviewActions';
import { SettlementCard } from './SettlementCard';
import { StartCampaignCard } from './StartCampaignCard';

/** One hired creator: their work, the brand's decisions about it, and their payment. */
export function CollabScreen({ id }: { id: string }) {
  const { colors } = useTheme();
  const { money } = useCurrency();
  const toast = useToast();
  const confirm = useConfirm();
  const chat = useOpenChat();
  const refresh = useBrandRefresh();
  const [review, setReview] = useState<ReviewTarget | null>(null);
  const query = useApi(['brand', 'collab', id], () => DeliverableService.getParticipantDetails(id));
  const participant = query.data?.id === id ? query.data : undefined;
  const campaign = participant?.campaign;
  const deal = participant ? dealOf(participant) : null;
  const deliverables = useMemo(() => sortDeliverables(participant?.deliverables), [participant?.deliverables]);
  const reviewable = !!participant && canReview(participant);
  const reviews = useApi(['review-status', participant?.campaignId ?? ''], () => ReviewService.getReviewStatus(participant!.campaignId), { enabled: reviewable });
  const finish = useMutation({
    mutationFn: () => DeliverableService.completeParticipant(id),
    onSuccess: () => toast.success('Collaboration completed'),
    onError: (error) => toast.error(messageOf(error)),
    onSettled: () => refresh(),
  });
  const askFinish = async () => {
    if (deal && (await confirm({ title: 'Complete this collaboration?', message: `All work from ${deal.name} is approved. Completing it releases the reserved fee to them.`, confirmLabel: 'Complete' }))) finish.mutate();
  };
  const rate = reviewable && reviews.data && !reviews.data.reviewedInfluencerIds.includes(participant.influencerProfileId);
  const unpaid = participant?.status === 'PARTICIPANT_COMPLETED' && deal?.allDone && Number(participant.agreedAmount) > 0 && participant.allocationStatus !== 'RELEASED';

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <StackHeader title="Collaboration" subtitle={campaign?.title || ' '} right={<IconButton icon={MessageCircle} label="Message creator" disabled={!deal || !!chat.pendingKey} onPress={() => chat.open(deal?.userId, participant?.campaignId, 'creator')} />} />
      <Screen onRefresh={refresh}>
        {!participant || !deal ? (query.isError ? <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} /> : <SkeletonCards count={3} height={230} />) : (
          <>
            <Card pill={deal.stage}>
              <Pressable accessibilityRole="button" accessibilityLabel={`View ${deal.name}’s profile`} onPress={() => router.push(`/creator/${deal.profileId}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <Avatar uri={deal.avatarUrl} name={deal.name} size={52} />
                <Stack gap={2} style={{ flex: 1, minWidth: 0 }}><Text size={18} weight="extrabold" lines={1}>{deal.name}</Text><Text size={12.5} color="accent" weight="semibold">View profile</Text></Stack>
              </Pressable>
              <Row justify="space-between" align="flex-end" gap={space.md}>
                <Stack gap={3} style={{ flex: 1, minWidth: 0 }}><Label color="accent">Agreed fee</Label><Text size={22} weight="extrabold" lines={1} adjustsFontSizeToFit>{money(participant.agreedAmount, participant.agreedCurrency)}</Text></Stack>
                <Stack gap={3} style={{ alignItems: 'flex-end' }}><Label>Joined</Label><Text size={13} weight="bold">{formatDate(participant.joinedAt)}</Text></Stack>
              </Row>
              <Stack gap={6}><Row justify="space-between"><Text size={12} color="muted">{`${deal.done} of ${deal.total} deliverables done`}</Text><Text size={12} weight="bold">{`${deal.percent}%`}</Text></Row><ProgressBar value={deal.percent} tone={deal.percent === 100 ? 'emerald' : 'purple'} /></Stack>
              {participant.status === 'PARTICIPANT_ACTIVE' && deal.allDone ? <Button variant="success" size="lg" icon={CheckCheck} title="Complete collaboration" loading={finish.isPending} onPress={() => void askFinish()} /> : null}
              {rate ? <Button variant="soft" tone="amber" icon={Star} title={`Rate ${deal.name}`} onPress={() => setReview({ campaignId: participant.campaignId, type: 'BRAND_TO_INFLUENCER', name: deal.name, influencerId: participant.influencerProfileId })} /> : null}
            </Card>
            {participant.status === 'CONFIRMED' && campaign ? <StartCampaignCard campaign={campaign} participants={[participant]} /> : null}
            {unpaid ? <SettlementCard participant={participant} name={deal.name} onDone={refresh} /> : null}
            <SectionTitle title="Deliverables" subtitle="Review drafts, ask for changes and verify live posts" />
            {deliverables.length ? deliverables.map((item) => <DeliverableCard key={`${item.id}-${item.version}-${item.status}`} deliverable={item} view="brand">{participant.status === 'PARTICIPANT_ACTIVE' ? <ReviewActions deliverable={item} onDone={refresh} /> : null}</DeliverableCard>)
              : <EmptyState title="No deliverables" message="This campaign’s brief has no deliverables for this creator." />}
            <PaymentCard participant={participant} />
          </>
        )}
      </Screen>
      <ReviewSheet target={review} onClose={() => setReview(null)} onDone={() => reviews.refetch()} />
    </View>
  );
}
