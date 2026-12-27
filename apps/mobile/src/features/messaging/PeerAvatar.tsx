import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@/theme';
import { Avatar } from '@/ui';

export function PeerAvatar({ name, uri, online, size = 46 }: { name: string; uri?: string | null; online: boolean; size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ width: size, height: size }}>
      <Avatar uri={uri} name={name} size={size} />
      {online ? <View accessibilityLabel="Online" style={{ position: 'absolute', right: 0, bottom: 0, width: 13, height: 13, borderRadius: 7, borderWidth: 2, borderColor: colors.card, backgroundColor: '#10B981' }} /> : null}
    </View>
  );
}
