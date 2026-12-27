import React from 'react';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useShown } from '@/hooks/useSheetState';
import type { CampaignApplicationItem } from '@/services/application.service';
import { space } from '@/theme';
import { Avatar, Badge, Button, InfoRow, Label, LinkRow, Notice, Row, Sheet, Stack, Text } from '@/ui';
import { formatDate } from '@/utils/dates';
import { compactNumber } from '@/utils/text';
import { applicantOf, pitchState } from './applicant';
import { PitchButtons } from './PitchCard';

type Buttons = React.ComponentProps<typeof PitchButtons>;

export function PitchSheet({ application, onClose, onProfile, ...buttons }: Omit<Buttons, 'application'> & { application: CampaignApplicationItem | null; onClose: () => void; onProfile: () => void }) {
  const { money } = useCurrency();
  const item = useShown(application);
  if (!item) return null;
  const creator = applicantOf(item);
  const state = pitchState(item, buttons.offers);
  const match = item.matchSnapshot;
  return (
    <Sheet open={!!application} onClose={onClose} tall title={creator.name} subtitle={item.campaign?.title || creator.handle} footer={state.canDecide ? <PitchButtons application={item} {...buttons} /> : <Button flex variant="outline" title="Close" onPress={onClose} />}>
      <Row gap={space.md}>
        <Avatar uri={creator.avatarUrl} name={creator.name} size={56} />
        <Stack gap={5} style={{ flex: 1, minWidth: 0 }}>
          <Row wrap gap={6}><Badge tone={state.pill.tone}>{state.pill.label}</Badge>{match?.score ? <Badge tone="purple">{`${Math.round(match.score)}% match`}</Badge> : null}</Row>
          <Text size={12.5} color="muted" lines={1}>{[creator.handle, creator.location].filter(Boolean).join(' · ')}</Text>
        </Stack>
      </Row>
      {creator.niches.length ? <Row wrap gap={6}>{creator.niches.map((niche) => <Badge key={niche} size="sm">{niche}</Badge>)}</Row> : null}
      {state.counter ? <Notice tone={state.countered ? 'amber' : 'blue'} title={state.countered ? `Asks for ${money(state.counter.amount, state.counter.currency)}` : `You proposed ${money(state.counter.amount, state.counter.currency)}`}>{state.counter.notes || (state.countered ? 'Accept, decline or send another counter offer.' : 'Waiting for the creator to reply.')}</Notice> : null}
      <InfoRow label="Proposed fee" value={Number(item.proposedAmount) > 0 ? money(item.proposedAmount, item.proposedCurrency) : 'Flexible'} strong />
      <InfoRow label="Followers" value={creator.followers ? compactNumber(creator.followers) : 'Not reported'} />
      <InfoRow label="Engagement" value={creator.engagement ? `${creator.engagement.toFixed(1)}%` : 'Not reported'} />
      <InfoRow label="Sent" value={formatDate(item.submittedAt)} />
      <Stack gap={5}><Label>Pitch</Label><Text size={13.5} color="secondary" style={{ lineHeight: 21 }}>{item.applicationMessage || 'No message was added.'}</Text></Stack>
      {item.contentIdea && item.contentIdea !== item.applicationMessage ? <Stack gap={5}><Label>Content idea</Label><Text size={13.5} color="secondary" style={{ lineHeight: 21 }}>{item.contentIdea}</Text></Stack> : null}
      {item.portfolioUrls?.length ? <Stack gap={5}><Label>Past work</Label>{item.portfolioUrls.map((url) => <LinkRow key={url} url={url} />)}</Stack> : null}
      <Button variant="soft" title="View full profile" onPress={onProfile} />
    </Sheet>
  );
}
