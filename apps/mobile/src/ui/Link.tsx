import React from 'react';
import { ExternalLink } from 'lucide-react-native';
import { Pressable } from 'react-native';
import { isWebLink, openLink } from '@/lib/links';
import { useTheme } from '@/theme';
import { Text } from './Text';

/** A web link. Text that is not a safe http(s) address is shown without being tappable. */
export function LinkRow({ url, label }: { url?: string | null; label?: string }) {
  const { colors } = useTheme();
  if (!url) return null;
  if (!isWebLink(url)) return <Text size={13} color="muted" lines={1}>{label || url}</Text>;
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`Open ${label || url}`} hitSlop={8} onPress={() => void openLink(url)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 28, opacity: pressed ? 0.6 : 1 })}>
      <Text size={13} weight="bold" color="accent" lines={1} style={{ flexShrink: 1 }}>{label || url.replace(/^https?:\/\//, '')}</Text>
      <ExternalLink size={14} color={colors.accentText} />
    </Pressable>
  );
}
