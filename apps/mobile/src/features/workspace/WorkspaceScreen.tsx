import React, { useMemo, useState } from 'react';
import { CheckCircle2, Circle, MessageCircle, Play, Wallet } from 'lucide-react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useOpenChat } from '@/hooks/useOpenChat';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { DeliverableService, type ParticipantDeliverableItem } from '@/services/deliverable.service';
import { isComplete } from '@/services/deliverable-workflow';
import { space, useTheme, type ToneName } from '@/theme';
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, IconButton, InfoRow, Label, Notice, ProgressBar, Row, Screen, SectionTitle, SkeletonCards, Stack, StackHeader, Text, useToast } from '@/ui';
import { formatDate } from '@/utils/dates';
import { GuidelinesCard, ProductCard } from '../campaigns/BriefSections';
import { STAGE_STYLE, sortDeliverables, summarize } from './collaboration';
import { DeliverableCard } from './DeliverableCard';
import { SubmitSheet, type SubmitTarget } from './SubmitSheet';

const PAYOUT: Record<string, { label: string; tone: ToneName }> = { COMPLETED: { label: 'Paid', tone: 'emerald' }, PROCESSING: { label: 'Processing', tone: 'blue' }, PENDING: { label: 'Pending', tone: 'amber' }, FAILED: { label: 'Failed', tone: 'rose' }, CANCELLED: { label: 'Cancelled', tone: 'slate' } };

export function PaymentCard({ participant }: { participant: any }) {
  const { money } = useCurrency();
  const payouts: any[] = participant.payouts ?? [];
  return (
    <Card>
      <SectionTitle icon={Wallet} title="Payment" />
      <InfoRow label="Agreed fee" value={money(participant.agreedAmount, participant.agreedCurrency)} strong />
      {participant.allocationStatus === 'ALLOCATED' ? <Notice tone="emerald">Funds are reserved for this collaboration.</Notice> : participant.allocationStatus === 'RELEASED' ? <Notice tone="emerald">The fee has been credited to the creator’s balance.</Notice> : null}
      {payouts.length ? payouts.map((payout) => {
        const status = PAYOUT[payout.status] ?? { label: 'Status unavailable', tone: 'slate' as ToneName };
        return <InfoRow key={payout.id} label={payout.amount === undefined ? 'Payout' : money(payout.amount, payout.currency)} value={<Badge tone={status.tone}>{status.label}</Badge>} />;
      }) : participant.allocationStatus === 'RELEASED' ? null : <Text size={13} color="muted">No payouts recorded yet.</Text>}
    </Card>
  );
}

export function WorkspaceScreen({ id }: { id: string }) {
  const { colors } = useTheme();
  const { money } = useCurrency();
  const toast = useToast();
  const queryClient = useQueryClient();
  const chat = useOpenChat();
  const [target, setTarget] = useState<SubmitTarget | null>(null);
  const query = useApi(['workspace', id], () => DeliverableService.getParticipantDetails(id));
  const participant = query.data?.id === id ? query.data : undefined;
  const campaign = participant?.campaign ?? {};
  const deliverables = useMemo(() => sortDeliverables(participant?.deliverables), [participant?.deliverables]);
  const refresh = () => Promise.all([query.refetch(), queryClient.invalidateQueries({ queryKey: ['my-collaborations'] })]);
  const start = useMutation({
    mutationFn: () => DeliverableService.start(id),
    onSuccess: () => toast.success('Campaign started. You can submit content now.'),
    onError: (error) => toast.error(messageOf(error)),
    onSettled: refresh,
  });
  const message = () => chat.open(campaign.brandProfile?.userId ?? campaign.brandProfile?.user?.id, participant?.campaignId, 'brand');
  const info = participant ? summarize(participant) : null;
  const milestones = [
    { title: 'Offer accepted', done: !!participant },
    { title: 'Brief reviewed', done: !!participant?.startedAt },
    { title: 'Content submitted', done: deliverables.length > 0 && deliverables.every((item) => item.version > 0) },
    { title: 'Deliverables complete', done: deliverables.length > 0 && deliverables.every(isComplete) },
    { title: 'Payment completed', done: participant?.allocationStatus === 'RELEASED' || participant?.payouts?.[0]?.status === 'COMPLETED' },
  ];
  const canSubmit = participant?.status === 'PARTICIPANT_ACTIVE' && ['OPEN', 'FILLING', 'ACTIVE'].includes(campaign.status);

  const buttons = (item: ParticipantDeliverableItem) => {
    if (['PENDING', 'IN_PROGRESS', 'REVISION_REQUESTED'].includes(item.status)) return <Button title={item.status === 'REVISION_REQUESTED' ? 'Fix and resubmit' : 'Submit content'} disabled={!canSubmit} onPress={() => setTarget({ deliverable: item, publication: false })} />;
    if (['APPROVED', 'READY_TO_PUBLISH'].includes(item.status) && !isComplete(item)) return <Button title="Submit live link" disabled={!canSubmit} onPress={() => setTarget({ deliverable: item, publication: true })} />;
    return null;
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <StackHeader title="Workspace" subtitle={campaign.brandProfile?.companyName || ' '} right={<IconButton icon={MessageCircle} label="Message brand" disabled={!participant || !!chat.pendingKey} onPress={message} />} />
      <Screen onRefresh={refresh}>
        {!participant || !info ? (query.isError ? <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} /> : <SkeletonCards count={3} height={230} />) : (
          <>
            {campaign.status === 'DELETED' ? <Notice tone="amber">The brand deleted this campaign. Your records and chat are kept. Message the brand about your collaboration.</Notice> : null}
            <Card pill={STAGE_STYLE[info.stage]}>
              <Row gap={space.md}>
                <Avatar square uri={campaign.brandProfile?.logoUrl} name={campaign.brandProfile?.companyName} size={46} />
                <Text size={18} weight="extrabold" style={{ flex: 1, minWidth: 0 }}>{campaign.title}</Text>
              </Row>
              <Row justify="space-between" align="flex-end" gap={space.md}>
                <Stack gap={3} style={{ flex: 1, minWidth: 0 }}><Label color="accent">Agreed value</Label><Text size={22} weight="extrabold" lines={1} adjustsFontSizeToFit>{money(participant.agreedAmount, participant.agreedCurrency)}</Text></Stack>
                <Stack gap={3} style={{ alignItems: 'flex-end' }}><Label>Campaign ends</Label><Text size={13} weight="bold">{formatDate(campaign.endDate)}</Text></Stack>
              </Row>
              <Stack gap={6}><Row justify="space-between"><Text size={12} color="muted">{`${info.done} of ${info.total} deliverables done`}</Text><Text size={12} weight="bold">{`${info.percent}%`}</Text></Row><ProgressBar value={info.percent} tone={info.percent === 100 ? 'emerald' : 'purple'} /></Stack>
              <Stack gap={8}>
                {milestones.map(({ title, done }) => {
                  const Icon = done ? CheckCircle2 : Circle;
                  return <Row key={title} gap={8} accessible accessibilityLabel={`${title}, ${done ? 'done' : 'not done yet'}`}><Icon size={17} color={done ? '#10B981' : colors.placeholder} /><Text size={13} weight={done ? 'semibold' : 'regular'} color={done ? 'primary' : 'muted'}>{title}</Text></Row>;
                })}
              </Stack>
            </Card>
            {participant.status === 'CONFIRMED' && campaign.status !== 'DELETED' ? (
              <Card tone="purple"><Text size={13.5} color="secondary">Read the brief and requirements, then start the campaign to unlock submissions.</Text><Button icon={Play} title="I’ve read the brief · Start" loading={start.isPending} onPress={() => start.mutate()} /></Card>
            ) : null}
            <SectionTitle title="Your deliverables" />
            {deliverables.length ? deliverables.map((item) => <DeliverableCard key={item.id} deliverable={item} view="creator">{buttons(item)}</DeliverableCard>)
              : <EmptyState title="No deliverables assigned" message="Message the brand before you begin work." action={{ title: 'Message brand', onPress: message }} />}
            <GuidelinesCard campaign={campaign} />
            <ProductCard campaign={campaign} />
            <PaymentCard participant={participant} />
          </>
        )}
      </Screen>
      <SubmitSheet target={target} onClose={() => setTarget(null)} onSent={refresh} />
    </View>
  );
}
