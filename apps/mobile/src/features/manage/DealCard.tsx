import React from 'react';
import { ArrowRight, Star } from 'lucide-react-native';
import { router } from 'expo-router';
import { useCurrency } from '@/contexts/CurrencyContext';
import { space } from '@/theme';
import { Avatar, Badge, Button, Card, Label, ProgressBar, Row, Stack, Text } from '@/ui';
import { formatDate } from '@/utils/dates';
import { plural } from '@/utils/text';
import { dealOf } from './deal';

export function DealCard({ participant, showCampaign, onReview }: { participant: any; showCampaign?: boolean; onReview?: () => void }) {
  const { money } = useCurrency();
  const deal = dealOf(participant);
  return (
    <Card pill={deal.stage}>
      <Row gap={space.md}>
        <Avatar uri={deal.avatarUrl} name={deal.name} size={48} />
        <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
          <Text size={16} weight="extrabold" lines={1}>{deal.name}</Text>
          <Text size={12.5} color={showCampaign ? 'accent' : 'muted'} weight={showCampaign ? 'semibold' : 'regular'} lines={1}>{showCampaign ? participant.campaign?.title || 'Campaign' : deal.handle || 'Creator'}</Text>
        </Stack>
        <Stack gap={3} style={{ alignItems: 'flex-end' }}><Label>Agreed fee</Label><Text size={16} weight="extrabold">{money(participant.agreedAmount, participant.agreedCurrency)}</Text></Stack>
      </Row>
      <Stack gap={6}>
        <Row justify="space-between"><Text size={12} color="muted">{deal.total ? `${deal.done} of ${deal.total} deliverables done` : 'No deliverables'}</Text><Text size={12} weight="bold">{`${deal.percent}%`}</Text></Row>
        <ProgressBar value={deal.percent} tone={deal.percent === 100 ? 'emerald' : 'purple'} />
      </Stack>
      <Row justify="space-between" style={{ minHeight: 24 }}>
        <Text size={12.5} color="muted">{`Joined ${formatDate(participant.joinedAt)}`}</Text>
        {deal.waiting ? <Badge tone="amber" size="sm">{`${plural(deal.waiting, 'item')} to review`}</Badge> : participant.hasWorkedWithBrand ? <Badge tone="emerald" size="sm">Worked with you before</Badge> : null}
      </Row>
      <Row gap={space.sm}>
        {onReview ? <Button flex variant="soft" tone="amber" icon={Star} title="Rate creator" onPress={onReview} /> : null}
        <Button flex title={deal.waiting ? 'Review work' : 'View work'} iconRight={ArrowRight} onPress={() => router.push(`/collab/${participant.id}`)} />
      </Row>
    </Card>
  );
}
