import React from 'react';
import { CalendarClock, Check, MessageCircle, Repeat2, X } from 'lucide-react-native';
import { useCurrency } from '@/contexts/CurrencyContext';
import type { CampaignOfferItem } from '@/services/offer.service';
import { space, useTheme } from '@/theme';
import { Avatar, Button, Card, IconButton, Label, Row, Stack, StatCell, Text } from '@/ui';
import { formatShortDate } from '@/utils/dates';
import { paymentModel } from '../campaigns/campaign';
import { counterOf, isExpired, offerStatus, replyBy } from './offer';
import type { useOfferActions } from './useOfferActions';

interface OfferCardProps {
  offer: CampaignOfferItem;
  actions: ReturnType<typeof useOfferActions>;
  onOpen: () => void;
  onCounter: () => void;
  onMessage: () => void;
  messaging: boolean;
}

/** Accept, counter and decline, or withdrawing a counter that is waiting for the brand. */
export function OfferButtons({ offer, actions, onCounter }: Pick<OfferCardProps, 'offer' | 'actions' | 'onCounter'>) {
  if (offer.status !== 'PENDING' || isExpired(offer)) return null;
  const title = offer.application?.campaign?.title || 'this campaign';
  const busy = actions.pending?.id === offer.id ? actions.pending.action : null;
  if (counterOf(offer)?.by === 'INFLUENCER') return <Button flex variant="outline" title="Withdraw counter offer" loading={busy === 'withdrawCounter'} onPress={() => void actions.withdrawCounter(offer)} />;
  return (
    <>
      <IconButton icon={X} size={44} tone="rose" label="Decline offer" disabled={!!busy} onPress={() => void actions.decline(offer, title)} />
      <Button flex variant="outline" icon={Repeat2} title="Counter" disabled={!!busy} onPress={onCounter} />
      <Button flex variant="success" icon={Check} title="Accept" loading={busy === 'accept'} disabled={!!busy} onPress={() => void actions.accept(offer, title)} />
    </>
  );
}

export function OfferCard({ offer, actions, onOpen, onCounter, onMessage, messaging }: OfferCardProps) {
  const { colors } = useTheme();
  const { money } = useCurrency();
  const campaign = offer.application?.campaign ?? {};
  const brand = campaign.brandProfile ?? {};
  const counter = counterOf(offer);
  const canReply = offer.status === 'PENDING' && !isExpired(offer);
  return (
    <Card pill={offerStatus(offer)}>
      <Row gap={space.md}>
        <Avatar square uri={brand.logoUrl} name={brand.companyName} size={44} />
        <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
          <Text size={12} weight="semibold" color="accent" lines={1}>{brand.companyName || 'Brand'}</Text>
          <Text size={15.5} weight="extrabold" lines={2}>{campaign.title || 'Campaign offer'}</Text>
        </Stack>
        <IconButton icon={MessageCircle} label="Message brand" disabled={messaging} onPress={onMessage} />
      </Row>
      <Row justify="space-between" align="flex-end" gap={space.md}>
        <Stack gap={3} style={{ flex: 1, minWidth: 0 }}>
          <Label color="accent">{counter?.by === 'INFLUENCER' ? 'Brand’s offer' : 'Offer value'}</Label>
          <Text size={22} weight="extrabold" lines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{money(offer.compensationAmount, offer.compensationCurrency)}</Text>
        </Stack>
        {counter ? (
          <Stack gap={3} style={{ alignItems: 'flex-end', maxWidth: '50%' }}>
            <Label>{counter.by === 'INFLUENCER' ? 'You asked for' : 'Previously'}</Label>
            <Text size={16} weight="bold" color="secondary" lines={1}>{money(counter.by === 'INFLUENCER' ? counter.amount : counter.original, counter.currency)}</Text>
          </Stack>
        ) : null}
      </Row>
      <Row gap={space.sm}>
        <StatCell label="Payment" value={paymentModel(offer.compensationPaymentModel)} />
        <StatCell label="Dates" value={offer.startDate || offer.endDate ? `${formatShortDate(offer.startDate, 'Now')} – ${formatShortDate(offer.endDate, 'Open')}` : 'Not set'} />
      </Row>
      {canReply ? <Row gap={6}><CalendarClock size={14} color={colors.textMuted} /><Text size={12.5} color="muted">{replyBy(offer)}</Text></Row> : null}
      <Stack gap={space.sm} style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.md }}>
        {canReply ? <Row gap={space.sm}><OfferButtons offer={offer} actions={actions} onCounter={onCounter} /></Row> : null}
        <Button variant="soft" title="View details" onPress={onOpen} />
      </Stack>
    </Card>
  );
}
