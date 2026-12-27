import React, { useState } from 'react';
import { Bookmark, Building2, Package, Send, Star, Target } from 'lucide-react-native';
import { View } from 'react-native';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useSavedIds } from '@/hooks/useSavedIds';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { DirectoryService, type CompanyProfile } from '@/services/directory.service';
import { ReviewService } from '@/services/review.service';
import { space, useTheme } from '@/theme';
import { Avatar, Badge, BottomBar, Button, Card, Cover, EmptyState, ErrorState, IconButton, InfoRow, LinkRow, Row, Screen, SectionTitle, SkeletonCards, Stack, StackHeader, Text } from '@/ui';
import { plural } from '@/utils/text';
import { PitchSheet } from './PitchSheet';
import { budgetText } from './company';

export function CompanyScreen({ id }: { id: string }) {
  const { colors } = useTheme();
  const { money } = useCurrency();
  const saved = useSavedIds('saved_companies');
  const [pitch, setPitch] = useState<CompanyProfile | null>(null);
  const query = useApi(['companies'], DirectoryService.companies);
  const rating = useApi(['brand-rating', id], () => ReviewService.getBrandRating(id));
  const company = query.data?.find((item) => item.id === id);
  const audience = company?.targetAudience;
  const rows: [string, string | undefined][] = company ? [
    ['Budget', budgetText(company, money)],
    ['Campaigns', company.campaignFrequency || undefined],
    ['Platforms', company.targetPlatforms?.join(', ')],
    ['Creator size', company.creatorTiers?.join(', ')],
    ['Creator locations', company.creatorLocations?.join(', ')],
    ['Audience', [audience?.gender && audience.gender !== 'All' ? audience.gender : '', audience?.ageRanges?.join(', '), audience?.locations?.join(', ')].filter(Boolean).join(' · ')],
    ['Interests', audience?.interests?.join(', ')],
  ] : [];
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <StackHeader title="Company" subtitle={company?.companyName || ' '} right={<IconButton icon={Bookmark} active={saved.has(id)} label={saved.has(id) ? 'Remove from saved' : 'Save company'} onPress={() => saved.toggle(id)} />} />
      <Screen onRefresh={() => Promise.all([query.refetch(), rating.refetch()])} footer={company ? <BottomBar><Button flex size="lg" icon={Send} title="Pitch this brand" onPress={() => setPitch(company)} /></BottomBar> : undefined}>
        {!company ? (query.isPending ? <SkeletonCards count={3} height={190} /> : query.isError ? <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} /> : <EmptyState icon={Building2} title="Company not found" message="This brand is no longer listed." />) : (
          <>
            <Card>
              <Row gap={space.md}>
                <Avatar square uri={company.logoUrl} name={company.companyName} size={64} />
                <Stack gap={3} style={{ flex: 1, minWidth: 0 }}>
                  <Text size={20} weight="extrabold" accessibilityRole="header">{company.companyName}</Text>
                  <Text size={12.5} color="muted">{[company.industry, company.location, company.foundedYear && `Est. ${company.foundedYear}`].filter(Boolean).join(' · ')}</Text>
                </Stack>
              </Row>
              <Row gap={6} style={{ minHeight: 20 }}><Star size={15} color="#F59E0B" fill="#F59E0B" /><Text size={13} weight="bold">{rating.data?.totalReviews ? `${rating.data.averageRating.toFixed(1)} · ${plural(rating.data.totalReviews, 'review')}` : rating.isPending ? ' ' : 'No reviews yet'}</Text></Row>
              <LinkRow url={company.website} />
              <Text size={13.5} color="secondary" style={{ lineHeight: 21 }}>{company.description || 'This brand has not added a description yet.'}</Text>
              {company.brandValues?.length ? <Row wrap gap={6}>{company.brandValues.map((value) => <Badge key={value} tone="purple">{value}</Badge>)}</Row> : null}
            </Card>
            <Card>
              <SectionTitle icon={Target} title="What they look for" />
              {company.primaryGoals?.length ? <Row wrap gap={6}>{company.primaryGoals.map((goal) => <Badge key={goal} tone="blue">{goal}</Badge>)}</Row> : null}
              {rows.filter(([, value]) => value).map(([label, value]) => <InfoRow key={label} label={label} value={value} />)}
            </Card>
            {company.products?.length ? (
              <Card>
                <SectionTitle icon={Package} title="Products and services" />
                {company.products.map((product) => (
                  <Row key={product.id} gap={space.md} align="flex-start">
                    <Cover uri={product.imageUrl} height={56} style={{ width: 56 }} />
                    <Stack gap={2} style={{ flex: 1, minWidth: 0 }}><Text size={14} weight="bold">{product.name || product.productName}</Text>{product.description ? <Text size={12.5} color="muted" lines={3}>{product.description}</Text> : null}</Stack>
                  </Row>
                ))}
              </Card>
            ) : null}
          </>
        )}
      </Screen>
      <PitchSheet company={pitch} onClose={() => setPitch(null)} />
    </View>
  );
}
