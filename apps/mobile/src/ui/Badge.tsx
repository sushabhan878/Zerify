import React from 'react';
import { Image } from 'expo-image';
import type { LucideIcon } from 'lucide-react-native';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { radius, useTheme, type ToneName } from '@/theme';
import { Text } from './Text';

interface BadgeProps {
  children: string | number;
  tone?: ToneName;
  icon?: LucideIcon;
  size?: 'sm' | 'md';
  solid?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Badge({ children, tone = 'slate', icon: Icon, size = 'md', solid, style }: BadgeProps) {
  const palette = useTheme().tones[tone];
  const color = solid ? '#FFFFFF' : palette.text;
  return (
    <View
      style={[
        {
          alignSelf: 'flex-start',
          flexShrink: 1,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          height: size === 'sm' ? 20 : 24,
          paddingHorizontal: size === 'sm' ? 7 : 10,
          borderRadius: radius.full,
          borderWidth: 1,
          backgroundColor: solid ? palette.solid : palette.bg,
          borderColor: solid ? palette.solid : palette.border,
        },
        style,
      ]}
    >
      {Icon ? <Icon size={size === 'sm' ? 10 : 12} color={color} strokeWidth={2.4} /> : null}
      <Text size={size === 'sm' ? 10 : 11} weight="bold" color={color} lines={1} style={{ flexShrink: 1 }}>
        {children}
      </Text>
    </View>
  );
}

/** Unread / pending counter. Always the same height, so it never moves its neighbours. */
export function CountBadge({ count, tone = 'rose' }: { count: number; tone?: ToneName }) {
  const palette = useTheme().tones[tone];
  if (count <= 0) return null;
  return (
    <View style={{ minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, backgroundColor: palette.solid, alignItems: 'center', justifyContent: 'center' }}>
      <Text size={10} weight="extrabold" color="white" style={{ lineHeight: 13 }}>{count > 99 ? '99+' : count}</Text>
    </View>
  );
}

const PLATFORM_LOGOS: Record<string, number> = {
  instagram: require('@assets/social/instagram.png'),
  youtube: require('@assets/social/youtube.png'),
  facebook: require('@assets/social/facebook.png'),
  linkedin: require('@assets/social/linkedin.png'),
  threads: require('@assets/social/threads.png'),
  tiktok: require('@assets/social/tik-tok.png'),
  x: require('@assets/social/twitter.png'),
  twitter: require('@assets/social/twitter.png'),
};

export const platformName = (platform?: string | null) => {
  const names: Record<string, string> = { instagram: 'Instagram', youtube: 'YouTube', facebook: 'Facebook', linkedin: 'LinkedIn', threads: 'Threads', tiktok: 'TikTok', x: 'X (Twitter)', twitter: 'X (Twitter)', twitch: 'Twitch', pinterest: 'Pinterest', snapchat: 'Snapchat' };
  return names[(platform || '').toLowerCase()] || platform || 'Social';
};

export function PlatformIcon({ platform, size = 18 }: { platform?: string | null; size?: number }) {
  const { colors } = useTheme();
  const source = PLATFORM_LOGOS[(platform || '').toLowerCase()];
  if (!source) return <View style={{ width: size, height: size, borderRadius: size / 4, backgroundColor: colors.muted }} />;
  return <Image source={source} style={{ width: size, height: size }} contentFit="contain" accessibilityLabel={platformName(platform)} />;
}

/** Logos for up to `max` platforms, with a "+2" for the rest. */
export function PlatformRow({ platforms, size = 18, max = 4 }: { platforms?: string[] | null; size?: number; max?: number }) {
  const list = Array.from(new Set((platforms || []).map((item) => item.toLowerCase())));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: size }}>
      {list.slice(0, max).map((item) => <PlatformIcon key={item} platform={item} size={size} />)}
      {list.length > max ? <Text size={11} weight="bold" color="muted">+{list.length - max}</Text> : null}
    </View>
  );
}
