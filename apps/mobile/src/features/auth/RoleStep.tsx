import React from 'react';
import { ArrowRight, Building2, Video, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import type { Role } from '@/services/auth.service';
import { radius, space, useTheme, type ToneName } from '@/theme';
import { Badge, Row, Stack, Text } from '@/ui';

const ROLES: { role: Role; tone: ToneName; icon: LucideIcon; tag: string; title: string; body: string }[] = [
  { role: 'INFLUENCER', tone: 'pink', icon: Video, tag: 'For Creators & Influencers', title: 'I am an Influencer', body: 'Find campaigns, submit your work and get paid.' },
  { role: 'BRAND', tone: 'purple', icon: Building2, tag: 'For Brands & Agencies', title: 'I am looking for Influencers', body: 'Launch campaigns and work with vetted creators.' },
];

export function RoleStep({ onSelect }: { onSelect: (role: Role) => void }) {
  const { colors, tones } = useTheme();
  return (
    <Stack gap={space.md}>
      {ROLES.map(({ role, tone, icon: Icon, tag, title, body }) => (
        <Pressable
          key={role}
          accessibilityRole="button"
          accessibilityLabel={`${title}. ${body}`}
          onPress={() => onSelect(role)}
          style={({ pressed }) => ({ overflow: 'hidden', borderRadius: radius.xl, borderWidth: 1.5, padding: space.xl, borderColor: pressed ? tones[tone].solid : tones[tone].border, backgroundColor: tones[tone].bg })}
        >
          <View pointerEvents="none" style={{ position: 'absolute', right: -18, bottom: -22, opacity: 0.13 }}>
            <Icon size={128} color={tones[tone].solid} strokeWidth={1.2} />
          </View>
          <Stack gap={space.sm}>
            <Badge tone={tone}>{tag}</Badge>
            <Row justify="space-between"><Text size={18.5} weight="extrabold" style={{ flex: 1, minWidth: 0 }}>{title}</Text><ArrowRight size={18} color={colors.textMuted} /></Row>
            <Text size={12.5} color="secondary">{body}</Text>
          </Stack>
        </Pressable>
      ))}
    </Stack>
  );
}
