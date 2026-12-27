import React from 'react';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/theme';
import { CountBadge, Text } from '@/ui';
import { tabsFor } from './nav';
import { useNavBadges } from './useNavBadges';

export function TabBar({ active }: { active: string }) {
  const { isBrand } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const badges = useNavBadges();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', justifyContent: 'center', backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border, paddingBottom: insets.bottom }}>
      {tabsFor(isBrand).map(({ route, label, short, icon: Icon, badge }) => {
        const selected = active === route;
        const count = badge ? badges[badge] : 0;
        return (
          <Pressable
            key={route}
            accessibilityRole="tab"
            accessibilityLabel={count ? `${label}, ${count} new` : label}
            accessibilityState={{ selected }}
            onPress={() => router.navigate(`/${route}` as never)}
            style={{ flex: 1, maxWidth: 130, height: 60, alignItems: 'center', justifyContent: 'center', gap: 3 }}
          >
            {/* Android drops the rounded corners of a view it had optimised away while transparent. */}
            <View collapsable={false} style={{ width: 52, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? '#9333EA' : 'transparent' }}>
              <Icon size={19} color={selected ? '#FFFFFF' : colors.textMuted} strokeWidth={2.1} />
              <View style={{ position: 'absolute', top: -5, right: -1 }}><CountBadge count={count} tone="pink" /></View>
            </View>
            <Text size={10.5} weight="bold" lines={1} color={selected ? 'accent' : 'muted'}>{short || label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
