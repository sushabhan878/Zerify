import React from 'react';
import { Send } from 'lucide-react-native';
import { useMutation } from '@tanstack/react-query';
import { useCurrency } from '@/contexts/CurrencyContext';
import { messageOf } from '@/services/api';
import { OfferService, type CampaignOfferItem } from '@/services/offer.service';
import { space } from '@/theme';
import { Avatar, Badge, Button, Card, EmptyState, Label, Notice, Row, Stack, Text, useConfirm, useToast } from '@/ui';
import { formatDate } from '@/utils/dates';
import { counterOf, offerStatus } from '../offers/offer';
import { applicantOf, isInvite } from './applicant';
import { useBrandRefresh } from './brandData';

export function SentOffers({ offers, onCounters }: { offers: CampaignOfferItem[]; onCounters: () => void }) {
  const { money } = useCurrency();
  const toast = useToast();
  const confirm = useConfirm();
  const refresh = useBrandRefresh();
  const cancel = useMutation({
    mutationFn: (id: string) => OfferService.cancelOffer(id),
    onSuccess: () => toast.success('Offer withdrawn'),
    onError: (error) => toast.error(messageOf(error)),
    onSettled: () => refresh(),
  });
  const ask = async (id: string, name: string) => {
    if (await confirm({ title: 'Withdraw this offer?', message: `${name} can no longer accept it.`, confirmLabel: 'Withdraw', danger: true })) cancel.mutate(id);
  };
  if (!offers.length) return <EmptyState icon={Send} title="No offers sent yet" message="Offers you send to applicants, and invitations from Find Creators, appear here." />;
  return offers.map((offer) => {
    const creator = applicantOf({ ...offer.application, influencerProfileId: offer.influencerProfileId });
    const counter = offer.status === 'PENDING' ? counterOf(offer) : null;
    const theirs = counter?.by === 'INFLUENCER';
    return (
      <Card key={offer.id} pill={theirs ? { label: 'Creator countered', tone: 'amber' } : offerStatus(offer)}>
        <Row gap={space.md}>
          <Avatar uri={creator.avatarUrl} name={creator.name} size={44} />
          <Stack gap={3} style={{ flex: 1, minWidth: 0 }}><Text size={15.5} weight="extrabold" lines={1}>{creator.name}</Text><Text size={12} color="muted">{`Sent ${formatDate(offer.sentAt)}`}</Text></Stack>
          <Stack gap={3} style={{ alignItems: 'flex-end' }}><Label>Offered fee</Label><Text size={16} weight="extrabold">{money(offer.compensationAmount, offer.compensationCurrency)}</Text></Stack>
        </Row>
        {isInvite(offer.application ?? {}) ? <Badge size="sm" tone="purple" style={{ alignSelf: 'flex-start' }}>Direct invitation</Badge> : null}
        {offer.customNotes ? <Text size={13} color="secondary" lines={3}>{offer.customNotes}</Text> : null}
        {counter ? <Notice tone={theirs ? 'amber' : 'blue'}>{theirs ? `${creator.name} asks for ${money(counter.amount, counter.currency)}.${counter.notes ? ` “${counter.notes}”` : ''}` : 'Your new terms are waiting for a reply.'}</Notice> : null}
        {theirs ? <Button title="Review counter offer" onPress={onCounters} /> : offer.status === 'PENDING' ? <Button variant="outline" title="Withdraw offer" loading={cancel.isPending && cancel.variables === offer.id} onPress={() => void ask(offer.id, creator.name)} /> : null}
      </Card>
    );
  });
}
