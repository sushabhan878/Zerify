import React from 'react';
import { Menu } from 'lucide-react-native';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useProfile } from '@/contexts/useProfile';
import { space, useTheme } from '@/theme';
import { Avatar, IconButton, Row } from '@/ui';
import { Logo } from './Logo';

export function AppHeader({ onMenu }: { onMenu: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { data } = useProfile();
  return (
    <View style={{ paddingTop: insets.top, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <Row justify="space-between" style={{ height: 58, paddingHorizontal: space.lg }}>
        <Logo />
        <Row gap={space.md}>
          <Pressable accessibilityRole="button" accessibilityLabel="Open settings" onPress={() => router.navigate('/settings')} hitSlop={6}>
            <Avatar uri={data?.avatarUrl || data?.logoUrl} name={data?.companyName || data?.displayName} size={34} />
          </Pressable>
          <IconButton icon={Menu} label="Open menu" onPress={onMenu} />
        </Row>
      </Row>
    </View>
  );
}
