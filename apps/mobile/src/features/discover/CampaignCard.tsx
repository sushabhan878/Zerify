import React from 'react';
import { ArrowUpRight, Bookmark, CheckCircle2, Clock, Gift, Send, Sparkles } from 'lucide-react-native';
import { Pressable } from 'react-native';
import { useCurrency } from '@/contexts/CurrencyContext';
import type { CampaignItem } from '@/services/campaign.service';
import { space, useTheme } from '@/theme';
import { Avatar, Badge, Button, Card, IconButton, Label, PlatformRow, Row, Stack, Text } from '@/ui';
import { closedReason, compensationText, deadlineText } from '../campaigns/campaign';

interface CampaignCardProps {
  campaign: CampaignItem;
  applied: boolean;
  saved: boolean;
  onSave: (id: string) => void;
  onOpen: (campaign: CampaignItem) => void;
  onApply: (campaign: CampaignItem) => void;
}

export const CampaignCard = React.memo(function CampaignCard({ campaign, applied, saved, onSave, onOpen, onApply }: CampaignCardProps) {
  const { colors } = useTheme();
  const { money } = useCurrency();
  const closed = closedReason(campaign);
  const brand = campaign.brandProfile?.companyName || 'Brand';
  return (
    <Card gap={space.md} pill={campaign.matchScore ? { label: `${Math.round(campaign.matchScore)}% Match`, tone: 'indigo', icon: Sparkles, solid: true, right: true } : undefined}>
      <Row gap={space.md}>
        <Avatar square uri={campaign.brandProfile?.logoUrl} name={brand} size={46} />
        <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
          <Row gap={5}>
            <Text size={14.5} weight="extrabold" lines={1} style={{ flexShrink: 1 }}>{brand}</Text>
            {(campaign as any).isVerifiedBrand ? <CheckCircle2 size={15} color="#7C3AED" accessibilityLabel="Verified brand" /> : null}
          </Row>
          <Text size={12} weight="semibold" color="accent" lines={1}>{campaign.industry || 'General'}</Text>
        </Stack>
        <IconButton icon={Bookmark} label={saved ? 'Remove from saved' : 'Save campaign'} active={saved} onPress={() => onSave(campaign.id)} />
      </Row>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${campaign.title}`} onPress={() => onOpen(campaign)} style={{ gap: 5 }}>
        <Text size={17} weight="extrabold" lines={2}>{campaign.title}</Text>
        <Text size={13} color="muted" lines={2}>{campaign.description || 'No description provided.'}</Text>
      </Pressable>
      <Row justify="space-between" gap={space.md} align="flex-end">
        <Stack gap={3} style={{ flex: 1, minWidth: 0 }}>
          <Label size={10} color="accent">Compensation</Label>
          <Text size={18} weight="extrabold" lines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{compensationText(campaign, money)}</Text>
        </Stack>
        <PlatformRow platforms={campaign.platforms} size={22} max={3} />
      </Row>
      <Row wrap gap={6}>
        <Badge tone="slate" icon={Clock}>{deadlineText(campaign.applicationDeadline)}</Badge>
        {campaign.product?.hasFreeProduct ? <Badge tone="pink" icon={Gift}>{campaign.product.freeProductValue ? `Free product · ${money(campaign.product.freeProductValue, campaign.budgetCurrency)}` : 'Free product'}</Badge> : null}
      </Row>
      <Row gap={space.sm} style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.md }}>
        <Button flex variant="outline" title="View brief" iconRight={ArrowUpRight} onPress={() => onOpen(campaign)} />
        {applied ? <Button flex variant="soft" tone="emerald" icon={CheckCircle2} title="Applied" onPress={() => onOpen(campaign)} />
          : closed ? <Button flex variant="soft" tone="slate" icon={Clock} title="Closed" disabled />
            : <Button flex title="Apply now" icon={Send} onPress={() => onApply(campaign)} />}
      </Row>
    </Card>
  );
});
