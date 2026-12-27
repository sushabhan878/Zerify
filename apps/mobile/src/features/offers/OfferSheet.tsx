import React from 'react';
import { MessageCircle } from 'lucide-react-native';
import { router } from 'expo-router';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useShown } from '@/hooks/useSheetState';
import type { CampaignOfferItem } from '@/services/offer.service';
import { Badge, Button, InfoRow, Label, Notice, Row, Sheet, Stack, Text } from '@/ui';
import { formatDate } from '@/utils/dates';
import { DeliverableList } from '../campaigns/DeliverableList';
import { paymentModel } from '../campaigns/campaign';
import { OfferButtons } from './OfferCard';
import { counterOf, offerStatus } from './offer';
import type { useOfferActions } from './useOfferActions';

export function OfferSheet({ offer, actions, onClose, onCounter, onMessage }: { offer: CampaignOfferItem | null; actions: ReturnType<typeof useOfferActions>; onClose: () => void; onCounter: () => void; onMessage: () => void }) {
  const { money } = useCurrency();
  const item = useShown(offer);
  const campaign = item?.application?.campaign;
  const counter = counterOf(item);
  const status = item ? offerStatus(item) : null;
  return (
    <Sheet open={!!offer} onClose={onClose} tall title={campaign?.title || 'Offer'} subtitle={campaign?.brandProfile?.companyName} footer={item?.status === 'PENDING' ? <OfferButtons offer={item} actions={actions} onCounter={onCounter} /> : <Button flex variant="outline" title="Close" onPress={onClose} />}>
      {item && status ? (
        <>
          <Row justify="space-between">
            <Text size={26} weight="extrabold" lines={1} adjustsFontSizeToFit style={{ flex: 1 }}>{money(item.compensationAmount, item.compensationCurrency)}</Text>
            <Badge tone={status.tone}>{status.label}</Badge>
          </Row>
          {counter ? (
            <Notice tone={counter.by === 'INFLUENCER' ? 'blue' : 'amber'} title={counter.by === 'INFLUENCER' ? `You proposed ${money(counter.amount, counter.currency)}` : `The brand now offers ${money(counter.amount, counter.currency)}`}>
              {counter.notes || (counter.by === 'INFLUENCER' ? 'Waiting for the brand to reply.' : 'You can accept, decline or counter again.')}
            </Notice>
          ) : null}
          <InfoRow label="Payment" value={paymentModel(item.compensationPaymentModel)} />
          <InfoRow label="Starts" value={formatDate(item.startDate)} />
          <InfoRow label="Ends" value={formatDate(item.endDate)} />
          <InfoRow label="Reply by" value={formatDate(item.responseDeadline, 'No deadline')} />
          <InfoRow label="Received" value={formatDate(item.sentAt)} />
          {item.customNotes ? <Stack gap={5}><Label>Message from the brand</Label><Text size={13.5} color="secondary" style={{ lineHeight: 21 }}>{item.customNotes}</Text></Stack> : null}
          <Stack gap={2}><Label>Deliverables</Label><DeliverableList items={item.termsSnapshot?.deliverables ?? campaign?.deliverables} /></Stack>
          <Row gap={8}>
            <Button flex variant="outline" title="Full brief" onPress={() => { onClose(); router.push(`/campaign/${item.campaignId}`); }} />
            <Button flex variant="soft" icon={MessageCircle} title="Message" onPress={() => { onClose(); onMessage(); }} />
          </Row>
        </>
      ) : null}
    </Sheet>
  );
}
