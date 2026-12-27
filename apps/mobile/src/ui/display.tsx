import React, { useState } from 'react';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ImageIcon, type LucideIcon } from 'lucide-react-native';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { gradients, radius, space, useTheme, type ToneName } from '@/theme';
import { mediaUrl } from '@/utils/media';
import { Card, Row, Stack } from './layout';
import { Label, Text } from './Text';

const initials = (name?: string | null) =>
  (name || '').replace(/^@/, '').split(/[\s_.-]+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('') || 'Z';

/** Initials sit underneath the photo, so a slow or broken image never leaves a gap. */
export function Avatar({ uri, name, size = 44, square, ring }: { uri?: string | null; name?: string | null; size?: number; square?: boolean; ring?: boolean }) {
  const { colors } = useTheme();
  const source = mediaUrl(uri);
  const [failed, setFailed] = useState<string | null>(null);
  const corner = square ? Math.min(16, size / 3.2) : size / 2;
  const face = (
    <View style={{ width: size, height: size, borderRadius: corner, overflow: 'hidden', backgroundColor: colors.muted }}>
      <LinearGradient colors={[...gradients.primary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Text size={size * 0.36} weight="extrabold" color="white" allowFontScaling={false}>{initials(name)}</Text>
      </LinearGradient>
      {source && failed !== source ? <Image source={source} style={{ width: size, height: size, backgroundColor: colors.muted }} contentFit="cover" transition={120} onError={() => setFailed(source)} accessibilityLabel={name ? `${name} photo` : undefined} /> : null}
    </View>
  );
  if (!ring) return face;
  return (
    <LinearGradient colors={[...gradients.brand]} style={{ width: size + 6, height: size + 6, borderRadius: corner + 3, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size + 2, height: size + 2, borderRadius: corner + 1, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }}>{face}</View>
    </LinearGradient>
  );
}

/** Fixed-height image. Its box is reserved before the picture loads. */
export function Cover({ uri, height = 140, round = radius.md, style }: { uri?: string | null; height?: number; round?: number; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const source = mediaUrl(uri);
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <View style={[{ height, borderRadius: round, overflow: 'hidden', backgroundColor: colors.muted, alignItems: 'center', justifyContent: 'center' }, style]}>
      <ImageIcon size={26} color={colors.placeholder} />
      {source && failed !== source ? <Image source={source} style={{ position: 'absolute', inset: 0 }} contentFit="cover" transition={150} onError={() => setFailed(source)} /> : null}
    </View>
  );
}

export function IconTile({ icon: Icon, tone = 'purple', size = 40 }: { icon: LucideIcon; tone?: ToneName; size?: number }) {
  const palette = useTheme().tones[tone];
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, alignItems: 'center', justifyContent: 'center', borderWidth: 1, backgroundColor: palette.bg, borderColor: palette.border }}>
      <Icon size={size * 0.46} color={palette.text} strokeWidth={2.1} />
    </View>
  );
}

export interface Kpi { label: string; value: string; hint?: string; icon: LucideIcon; tone: ToneName }

/** Two per row. Every tile has the same height and long values shrink to fit instead of wrapping. */
export function KpiGrid({ items, loading }: { items: Kpi[]; loading?: boolean }) {
  const { tones, colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
      {items.map(({ label, value, hint, icon: Icon, tone }) => (
        <Card key={label} padding={14} gap={6} style={{ flexGrow: 1, flexBasis: '45%', minWidth: 0, minHeight: 112 }}>
          <Row justify="space-between" gap={6}>
            <Label lines={1} size={9.5} style={{ flex: 1, minWidth: 0 }}>{label}</Label>
            <Icon size={16} color={tones[tone].text} />
          </Row>
          <Text size={22} weight="extrabold" lines={1} adjustsFontSizeToFit minimumFontScale={0.6} color={loading ? colors.placeholder : 'primary'}>{loading ? '—' : value}</Text>
          <Text size={11.5} color="muted" lines={1}>{loading ? ' ' : hint || ' '}</Text>
        </Card>
      ))}
    </View>
  );
}

export function SectionTitle({ title, subtitle, right, icon: Icon }: { title: string; subtitle?: string; right?: React.ReactNode; icon?: LucideIcon }) {
  const { colors } = useTheme();
  return (
    <Row justify="space-between" gap={space.md}>
      <Row gap={8} style={{ flex: 1, minWidth: 0 }}>
        {Icon ? <Icon size={17} color={colors.accentText} /> : null}
        <Stack gap={1} style={{ flex: 1, minWidth: 0 }}>
          <Text size={15.5} weight="extrabold" lines={2} accessibilityRole="header">{title}</Text>
          {subtitle ? <Text size={12} color="muted">{subtitle}</Text> : null}
        </Stack>
      </Row>
      {right}
    </Row>
  );
}

/** Label on the left, value on the right. The value wraps instead of pushing the label out. */
export function InfoRow({ label, value, strong, color }: { label: string; value?: React.ReactNode; strong?: boolean; color?: string }) {
  return (
    <Row justify="space-between" align="flex-start" gap={space.lg}>
      <Text size={13} color="muted" style={{ flexShrink: 0, maxWidth: '50%' }}>{label}</Text>
      {typeof value === 'string' || typeof value === 'number' ? <Text size={strong ? 15 : 13} weight={strong ? 'extrabold' : 'semibold'} color={color} align="right" style={{ flex: 1, minWidth: 0 }}>{value}</Text> : value ?? <Text size={13} color="muted">—</Text>}
    </Row>
  );
}

/** Small stat inside a card, laid out in equal columns. */
export function StatCell({ label, value, color }: { label: string; value: string; color?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, minWidth: 0, paddingVertical: 9, paddingHorizontal: 10, borderRadius: radius.md, backgroundColor: colors.muted, gap: 2 }}>
      <Label size={9} lines={1}>{label}</Label>
      <Text size={13} weight="bold" lines={1} color={color} adjustsFontSizeToFit minimumFontScale={0.75}>{value}</Text>
    </View>
  );
}
