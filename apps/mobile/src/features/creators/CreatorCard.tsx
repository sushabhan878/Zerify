import React from 'react';
import { ArrowUpRight, Bookmark, MapPin, Send } from 'lucide-react-native';
import { router } from 'expo-router';
import { Pressable } from 'react-native';
import { useCurrency } from '@/contexts/CurrencyContext';
import type { CreatorProfile } from '@/services/directory.service';
import { space, useTheme } from '@/theme';
import { Avatar, Badge, Button, Card, IconButton, PlatformRow, Row, Stack, StatCell, Text } from '@/ui';
import { compactNumber } from '@/utils/text';
import { engagementOf, followersOf, nameOf, platformsOf } from './creator';

export const CreatorCard = React.memo(function CreatorCard({ creator, saved, onSave, onInvite }: { creator: CreatorProfile; saved: boolean; onSave: (id: string) => void; onInvite: (creator: CreatorProfile) => void }) {
  const { colors } = useTheme();
  const { money } = useCurrency();
  const name = nameOf(creator);
  const followers = followersOf(creator);
  const engagement = engagementOf(creator);
  const niches = creator.niches ?? [];
  const open = () => router.push(`/creator/${creator.id}`);
  return (
    <Card>
      <Row gap={space.md}>
        <Pressable accessibilityRole="button" accessibilityLabel={`View ${name}`} onPress={open} style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Avatar uri={creator.avatarUrl} name={name} size={56} />
          <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
            <Text size={16.5} weight="extrabold" lines={1}>{name}</Text>
            <Text size={12.5} weight="semibold" color="accent" lines={1}>{creator.handle ? `@${creator.handle.replace(/^@/, '')}` : 'Creator'}</Text>
            <Row gap={4} style={{ minHeight: 17 }}><MapPin size={12} color={colors.textMuted} /><Text size={12} color="muted" lines={1} style={{ flex: 1 }}>{creator.location || 'Location not shared'}</Text></Row>
          </Stack>
        </Pressable>
        <IconButton icon={Bookmark} active={saved} label={saved ? `Remove ${name} from saved` : `Save ${name}`} onPress={() => onSave(creator.id)} />
      </Row>
      <Row justify="space-between" gap={space.sm} style={{ minHeight: 24 }}>
        <Row gap={6} style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>{niches.slice(0, 2).map((niche) => <Badge key={niche} size="sm" tone="purple">{niche}</Badge>)}{niches.length > 2 ? <Badge size="sm">{`+${niches.length - 2}`}</Badge> : null}</Row>
        <PlatformRow platforms={platformsOf(creator)} size={18} max={3} />
      </Row>
      <Row gap={space.sm}>
        <StatCell label="Followers" value={followers ? compactNumber(followers) : '—'} />
        <StatCell label="Engagement" value={engagement ? `${engagement.toFixed(1)}%` : '—'} />
        <StatCell label="From" value={creator.minPricePerReel ? money(creator.minPricePerReel, creator.currency) : 'Ask'} />
      </Row>
      <Row gap={space.sm}><Button flex variant="outline" title="Profile" iconRight={ArrowUpRight} onPress={open} /><Button flex icon={Send} title="Invite" onPress={() => onInvite(creator)} /></Row>
    </Card>
  );
});
