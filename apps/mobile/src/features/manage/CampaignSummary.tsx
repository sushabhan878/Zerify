import React from 'react';
import { CalendarClock } from 'lucide-react-native';
import { useCurrency } from '@/contexts/CurrencyContext';
import type { CampaignItem } from '@/services/campaign.service';
import { space, useTheme } from '@/theme';
import { Badge, Label, PlatformRow, ProgressBar, Row, Stack, StatCell, Text } from '@/ui';
import { formatDate } from '@/utils/dates';
import { objectives, paymentModel } from '../campaigns/campaign';
import { isInvite } from './applicant';

export const pitchCount = (campaign: CampaignItem) => {
  const applications = (campaign as any).applications;
  return Array.isArray(applications) ? applications.filter((item: any) => !isInvite(item)).length : campaign._count?.applications ?? 0;
};

/** Budget, hiring progress and dates of a campaign. The list and the management screen show the same block. */
export function CampaignSummary({ campaign, hired, pitches, full }: { campaign: CampaignItem; hired: number; pitches: number; full?: boolean }) {
  const { colors } = useTheme();
  const { money } = useCurrency();
  const slots = campaign.targetParticipants || 1;
  const tags = [campaign.industry, ...objectives(campaign.objective)].filter((tag): tag is string => !!tag);
  const visible = full ? tags : tags.slice(0, 3);
  return (
    <>
      <Row gap={space.md} align="flex-start">
        <Text size={full ? 21 : 17} weight="extrabold" lines={full ? undefined : 2} style={{ flex: 1, minWidth: 0 }}>{campaign.title}</Text>
        <PlatformRow platforms={campaign.platforms} size={20} max={3} />
      </Row>
      {visible.length ? <Row wrap gap={6}>{visible.map((tag) => <Badge key={tag} size="sm">{tag}</Badge>)}{tags.length > visible.length ? <Badge size="sm">{`+${tags.length - visible.length}`}</Badge> : null}</Row> : null}
      {campaign.description ? <Text size={13} color="secondary" lines={full ? 6 : 2}>{campaign.description}</Text> : null}
      <Row justify="space-between" align="flex-end" gap={space.md}>
        <Stack gap={3} style={{ flex: 1, minWidth: 0 }}><Label color="accent">Total budget</Label><Text size={21} weight="extrabold" lines={1} adjustsFontSizeToFit>{campaign.budgetPaymentModel === 'BARTER' ? 'Product barter' : campaign.budgetTotalAmount ? money(campaign.budgetTotalAmount, campaign.budgetCurrency) : 'Not set'}</Text></Stack>
        <Badge tone="purple">{paymentModel(campaign.budgetPaymentModel)}</Badge>
      </Row>
      <Row gap={space.sm}><StatCell label="Creators hired" value={`${hired} of ${slots}`} /><StatCell label="Pitches" value={String(pitches)} /></Row>
      <ProgressBar value={Math.min(100, (hired / slots) * 100)} tone={hired >= slots ? 'emerald' : 'purple'} />
      <Row gap={6}><CalendarClock size={14} color={colors.textMuted} /><Text size={12.5} color="muted" lines={1} style={{ flex: 1 }}>{campaign.applicationDeadline ? `Apply by ${formatDate(campaign.applicationDeadline)}` : `Created ${formatDate(campaign.createdAt)}`}</Text></Row>
    </>
  );
}
