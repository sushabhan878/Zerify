import React, { useEffect, useState } from 'react';
import { LogOut, Moon, Sun, X } from 'lucide-react-native';
import { router } from 'expo-router';
import { BackHandler, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/contexts/useProfile';
import { radius, space, useTheme } from '@/theme';
import { Avatar, Button, Card, CountBadge, IconButton, Label, ProgressBar, Row, Segmented, Stack, Text, useConfirm } from '@/ui';
import { Logo } from './Logo';
import { navFor } from './nav';
import { useNavBadges } from './useNavBadges';

export function Drawer({ open, active, onClose }: { open: boolean; active: string; onClose: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const width = Math.min(312, windowWidth * 0.86);
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(open ? 1 : 0, { duration: 220, easing: Easing.out(Easing.cubic) }, (finished) => {
      if (finished && !open) runOnJS(setMounted)(false);
    });
  }, [open, progress]);
  useEffect(() => {
    if (!open) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => subscription.remove();
  }, [open, onClose]);

  const panel = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - progress.value) * -width }] }));
  const backdrop = useAnimatedStyle(() => ({ opacity: progress.value }));
  if (!mounted) return null;
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }, backdrop]}>
        <Pressable accessibilityLabel="Close menu" style={{ flex: 1 }} onPress={onClose} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, width, backgroundColor: colors.card, borderRightWidth: 1, borderRightColor: colors.border, paddingTop: insets.top }, panel]}>
        <Row justify="space-between" style={{ height: 58, paddingHorizontal: space.lg }}>
          <Logo />
          <IconButton icon={X} label="Close menu" onPress={onClose} />
        </Row>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.md, paddingBottom: space.lg + insets.bottom, gap: space.lg }}>
          <DrawerContent active={active} onClose={onClose} />
        </ScrollView>
      </Animated.View>
    </View>
  );
}

function DrawerContent({ active, onClose }: { active: string; onClose: () => void }) {
  const { colors, mode, setMode } = useTheme();
  const { isBrand, user, signOut } = useAuth();
  const { data: profile } = useProfile();
  const badges = useNavBadges();
  const confirm = useConfirm();
  const completion = profile?.completionPercentage ?? 100;
  const name = (isBrand ? profile?.companyName : profile?.displayName) || user?.name || 'Your account';
  const go = (route: string) => { onClose(); router.navigate(`/${route}` as never); };
  const leave = async () => {
    onClose();
    if (await confirm({ title: 'Log out of Zerify?', message: 'You will need your email and password to sign in again.', confirmLabel: 'Log out', danger: true })) await signOut();
  };

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`${name}, open settings`} onPress={() => go('settings')}>
        <Card padding={space.md} gap={10} style={{ backgroundColor: colors.subtle }}>
          <Row gap={space.md}>
            <Avatar ring uri={profile?.avatarUrl || profile?.logoUrl} name={name} size={42} />
            <Stack gap={1} style={{ flex: 1, minWidth: 0 }}>
              <Text size={14} weight="extrabold" lines={1}>{name}</Text>
              <Text size={12} color="muted" lines={1}>{isBrand ? 'Brand account' : profile?.handle || 'Creator account'}</Text>
            </Stack>
          </Row>
          {completion < 100 ? (
            <Stack gap={5}>
              <Row justify="space-between"><Text size={11} weight="semibold" color="muted">Profile complete</Text><Text size={11} weight="extrabold" color="accent">{completion}%</Text></Row>
              <ProgressBar value={completion} height={5} />
            </Stack>
          ) : null}
        </Card>
      </Pressable>
      {navFor(isBrand).map((group) => (
        <Stack key={group.title} gap={3}>
          <Label size={10} style={{ paddingHorizontal: 12, paddingBottom: 3 }}>{group.title}</Label>
          {group.items.map(({ route, label, icon: Icon, badge }) => {
            const selected = active === route;
            return (
              <Pressable key={route} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => go(route)} style={({ pressed }) => ({ height: 44, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: selected ? '#9333EA' : pressed ? colors.muted : 'transparent' })}>
                <Icon size={18} color={selected ? '#FFFFFF' : colors.textMuted} strokeWidth={2.1} />
                <Text size={13.5} weight="bold" lines={1} color={selected ? 'white' : 'secondary'} style={{ flex: 1, minWidth: 0 }}>{label}</Text>
                {badge ? <CountBadge count={badges[badge]} tone="pink" /> : null}
              </Pressable>
            );
          })}
        </Stack>
      ))}
      <Stack gap={6}>
        <Label size={10} style={{ paddingHorizontal: 12 }}>Appearance</Label>
        <Segmented value={mode} onChange={setMode} items={[{ value: 'light', label: 'Light', icon: Sun }, { value: 'dark', label: 'Dark', icon: Moon }]} />
      </Stack>
      <Button variant="soft" tone="rose" icon={LogOut} title="Log out" onPress={() => void leave()} />
    </>
  );
}
