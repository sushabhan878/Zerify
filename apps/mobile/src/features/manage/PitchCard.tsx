import React from 'react';
import { Check, MessageCircle, Repeat2, Send, X } from 'lucide-react-native';
import { router } from 'expo-router';
import { Pressable } from 'react-native';
import { useCurrency } from '@/contexts/CurrencyContext';
import type { CampaignApplicationItem } from '@/services/application.service';
import type { CampaignOfferItem } from '@/services/offer.service';
import { space } from '@/theme';
import { Avatar, Badge, Button, Card, Checkbox, IconButton, PlatformIcon, Row, Stack, StatCell, Text } from '@/ui';
import { compactNumber } from '@/utils/text';
import { applicantOf, pitchState } from './applicant';
import type { usePitchActions } from './usePitchActions';

interface PitchProps {
  application: CampaignApplicationItem;
  offers?: CampaignOfferItem[];
  actions: ReturnType<typeof usePitchActions>;
  onOffer: () => void;
  onCounter: () => void;
}

export function PitchButtons({ application, offers, actions, onOffer, onCounter }: PitchProps) {
  const state = pitchState(application, offers);
  if (!state.canDecide) return null;
  const busy = actions.pending?.id === application.id ? actions.pending.action : null;
  const hasFee = state.countered || Number(application.proposedAmount) > 0;
  return (
    <>
      <IconButton icon={X} size={44} tone="rose" label="Decline" disabled={!!busy} onPress={() => void actions.reject(application, offers)} />
      <Button flex variant={hasFee ? 'outline' : 'primary'} icon={hasFee ? Repeat2 : Send} title={hasFee ? 'Counter' : 'Send offer'} disabled={!!busy} onPress={state.countered ? onCounter : onOffer} />
      {hasFee ? <Button flex variant="success" icon={Check} title="Accept" loading={busy === 'accept'} disabled={!!busy} onPress={() => void actions.accept(application, offers)} /> : null}
    </>
  );
}

interface PitchCardProps extends PitchProps { showCampaign?: boolean; compare?: { selected: boolean; toggle: () => void }; onOpen: () => void; onMessage: () => void; messaging: boolean }

export function PitchCard({ showCampaign, compare, onOpen, onMessage, messaging, ...pitch }: PitchCardProps) {
  const { money } = useCurrency();
  const { application, offers, actions } = pitch;
  const creator = applicantOf(application);
  const state = pitchState(application, offers);
  const fee = state.countered && state.counter ? money(state.counter.amount, state.counter.currency) : Number(application.proposedAmount) > 0 ? money(application.proposedAmount, application.proposedCurrency) : 'Flexible';
  return (
    <Card pill={state.pill}>
      <Row gap={space.md}>
        <Pressable accessibilityRole="button" accessibilityLabel={`View ${creator.name}’s profile`} onPress={() => router.push(`/creator/${creator.profileId}`)} style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Avatar uri={creator.avatarUrl} name={creator.name} size={48} />
          <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
            <Text size={16} weight="extrabold" lines={1}>{creator.name}</Text>
            <Row gap={5}><PlatformIcon platform={creator.platform} size={14} /><Text size={12.5} color="muted" lines={1} style={{ flex: 1 }}>{creator.handle || creator.niches[0] || 'Creator'}</Text></Row>
          </Stack>
        </Pressable>
        <IconButton icon={MessageCircle} label={`Message ${creator.name}`} disabled={messaging} onPress={onMessage} />
      </Row>
      {showCampaign ? <Text size={12.5} weight="semibold" color="accent" lines={1}>{application.campaign?.title || 'Campaign'}</Text> : null}
      <Row gap={space.sm}>
        <StatCell label="Followers" value={creator.followers ? compactNumber(creator.followers) : '—'} />
        <StatCell label="Engagement" value={creator.engagement ? `${creator.engagement.toFixed(1)}%` : '—'} />
        <StatCell label={state.countered ? 'Counter fee' : 'Fee'} value={fee} />
      </Row>
      {application.hasWorkedWithBrand ? <Badge tone="emerald" size="sm" style={{ alignSelf: 'flex-start' }}>Worked with you before</Badge> : null}
      {application.applicationMessage ? <Text size={13} color="secondary" lines={2}>{application.applicationMessage}</Text> : null}
      {state.canDecide ? <Row gap={space.sm}><PitchButtons {...pitch} /></Row> : null}
      <Row gap={space.sm}>
        {state.canShortlist ? <Button flex variant="outline" title="Shortlist" loading={actions.pending?.id === application.id && actions.pending.action === 'shortlist'} onPress={() => actions.shortlist(application)} /> : null}
        <Button flex variant="soft" title="View pitch" onPress={onOpen} />
      </Row>
      {compare ? <Checkbox label="Select to compare" checked={compare.selected} onChange={compare.toggle} /> : null}
    </Card>
  );
}
