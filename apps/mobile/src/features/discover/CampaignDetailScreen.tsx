import React, { useState } from 'react';
import { AlertCircle, Bookmark, Building2, CheckCircle2, ChevronRight, Clock, Gift, MinusCircle, Send, ShieldCheck, Sparkles, Users } from 'lucide-react-native';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useSavedIds } from '@/hooks/useSavedIds';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { CampaignService } from '@/services/campaign.service';
import { space, useTheme } from '@/theme';
import { Avatar, Badge, BottomBar, Button, Card, Cover, ErrorState, IconButton, Label, Notice, PlatformRow, Row, Screen, SectionTitle, SkeletonCards, Stack, StackHeader, Text } from '@/ui';
import { plural } from '@/utils/text';
import { DeliverablesCard, GuidelinesCard, ProductCard, RequirementsCard } from '../campaigns/BriefSections';
import { closedReason, compensationText, deadlineText } from '../campaigns/campaign';
import { ApplySheet } from './ApplySheet';
import { useMyApplications } from './useAppliedIds';

const RESULT = { MATCHED: { icon: CheckCircle2, tone: 'emerald' }, PARTIAL: { icon: MinusCircle, tone: 'amber' }, OTHER: { icon: AlertCircle, tone: 'rose' } } as const;

function MatchCard({ id }: { id: string }) {
  const { tones } = useTheme();
  const match = useApi(['eligibility', id], () => CampaignService.checkEligibility(id));
  if (match.isError) return null;
  return (
    <Card style={{ minHeight: 150 }}>
      <SectionTitle icon={Sparkles} title="How well you match" right={match.data ? <Badge tone="indigo" solid>{`${Math.round(match.data.score)}%`}</Badge> : null} />
      {match.data ? match.data.reasons.map((reason) => {
        const { icon: Icon, tone } = RESULT[reason.result as 'MATCHED' | 'PARTIAL'] ?? RESULT.OTHER;
        return (
          <Row key={reason.criterion} align="flex-start" gap={10}>
            <Icon size={17} color={tones[tone].text} />
            <Stack gap={1} style={{ flex: 1, minWidth: 0 }}><Text size={13} weight="bold">{reason.criterion}</Text><Text size={12.5} color="muted">{reason.details}</Text></Stack>
          </Row>
        );
      }) : <Text size={13} color="muted">Comparing this campaign with your profile…</Text>}
    </Card>
  );
}

export function CampaignDetailScreen({ id }: { id: string }) {
  const { colors } = useTheme();
  const { money } = useCurrency();
  const saved = useSavedIds('saved_campaigns');
  const applications = useMyApplications();
  const [applying, setApplying] = useState(false);
  const query = useApi(['campaign', id], () => CampaignService.getCampaignDetails(id));
  const campaign = query.data?.id === id ? query.data : undefined;
  const mine = applications.data?.find((item) => item.campaignId === id && item.status !== 'WITHDRAWN');
  const closed = campaign ? closedReason(campaign) : undefined;
  const brand = campaign?.brandProfile;

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <StackHeader title="Campaign brief" subtitle={brand?.companyName || ' '} right={<IconButton icon={Bookmark} label={saved.has(id) ? 'Remove from saved' : 'Save campaign'} active={saved.has(id)} onPress={() => saved.toggle(id)} />} />
      <Screen
        onRefresh={() => Promise.all([query.refetch(), applications.refetch()])}
        footer={campaign ? (
          <BottomBar>
            {mine ? <Button flex size="lg" variant="soft" tone="emerald" icon={CheckCircle2} title="Applied · View status" onPress={() => router.navigate(mine.status === 'OFFER_SENT' ? '/invitations' : '/applications')} />
              : <Button flex size="lg" icon={closed ? Clock : Send} title={closed ? 'Applications closed' : 'Apply and send pitch'} disabled={!!closed || applications.isPending} onPress={() => setApplying(true)} />}
          </BottomBar>
        ) : undefined}
      >
        {!campaign ? (query.isError ? <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} /> : <SkeletonCards count={3} height={230} />) : (
          <>
            <Card padding={0} style={{ overflow: 'hidden' }} gap={0}>
              <Cover uri={campaign.coverImageUrl} height={170} round={0} />
              <Stack style={{ padding: space.lg }}>
                <Pressable accessibilityRole="button" accessibilityLabel={`View ${brand?.companyName}`} disabled={!brand?.id} onPress={() => router.push(`/company/${brand?.id}`)}>
                  <Row gap={space.md}>
                    <Avatar square uri={brand?.logoUrl} name={brand?.companyName} size={44} />
                    <Stack gap={2} style={{ flex: 1, minWidth: 0 }}><Text size={14.5} weight="extrabold" lines={1}>{brand?.companyName || 'Brand'}</Text><Text size={12} color="muted" lines={1}>{[campaign.industry, brand?.location].filter(Boolean).join(' · ')}</Text></Stack>
                    <ChevronRight size={18} color={colors.placeholder} />
                  </Row>
                </Pressable>
                <Text size={21} weight="extrabold" accessibilityRole="header">{campaign.title}</Text>
                <Row wrap gap={6}>
                  <Badge tone="slate" icon={Clock}>{deadlineText(campaign.applicationDeadline)}</Badge>
                  <Badge tone="slate" icon={Users}>{plural(campaign._count?.applications ?? 0, 'applicant')}</Badge>
                  {(campaign as any).isVerifiedBrand ? <Badge tone="purple" icon={Building2}>Verified brand</Badge> : null}
                  {campaign.product?.hasFreeProduct ? <Badge tone="pink" icon={Gift}>Free product</Badge> : null}
                </Row>
                <Row justify="space-between" align="flex-end" gap={space.md} style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.md }}>
                  <Stack gap={3} style={{ flex: 1, minWidth: 0 }}><Label color="accent">Compensation</Label><Text size={20} weight="extrabold" lines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{compensationText(campaign, money)}</Text></Stack>
                  <PlatformRow platforms={campaign.platforms} size={24} />
                </Row>
              </Stack>
            </Card>
            {closed && !mine ? <Notice tone="amber">{closed}</Notice> : null}
            {(campaign as any).isEscrowFunded ? <Notice tone="emerald" icon={ShieldCheck} title="Campaign funding confirmed">The brand has funded this campaign through Zerify. Check the amount in your offer before accepting.</Notice> : null}
            <MatchCard id={id} />
            <GuidelinesCard campaign={campaign} />
            <DeliverablesCard campaign={campaign} />
            <ProductCard campaign={campaign} />
            <RequirementsCard campaign={campaign} />
          </>
        )}
      </Screen>
      <ApplySheet campaign={applying && campaign ? campaign : null} onClose={() => setApplying(false)} />
    </View>
  );
}
