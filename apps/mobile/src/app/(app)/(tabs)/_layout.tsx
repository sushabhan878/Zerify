import React, { useCallback, useState } from 'react';
import { Tabs, usePathname } from 'expo-router';
import { View } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { AppHeader } from '@/features/shell/AppHeader';
import { Drawer } from '@/features/shell/Drawer';
import { TabBar } from '@/features/shell/TabBar';
import { useTheme } from '@/theme';

const CREATOR_ROUTES = ['statistics', 'companies', 'discover', 'invitations', 'active', 'applications', 'network', 'payments'];
const BRAND_ROUTES = ['overview', 'creators', 'campaigns', 'saved', 'shortlists', 'deals', 'payouts'];

export default function TabsLayout() {
  const { isBrand } = useAuth();
  const { colors } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const active = usePathname().split('/')[1] || '';
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <AppHeader onMenu={() => setMenuOpen(true)} />
      <Tabs backBehavior="history" screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.canvas } }} tabBar={() => <TabBar active={active} />}>
        <Tabs.Protected guard={!isBrand}>{CREATOR_ROUTES.map((name) => <Tabs.Screen key={name} name={name} />)}</Tabs.Protected>
        <Tabs.Protected guard={isBrand}>{BRAND_ROUTES.map((name) => <Tabs.Screen key={name} name={name} />)}</Tabs.Protected>
        <Tabs.Screen name="messages" />
        <Tabs.Screen name="settings" />
      </Tabs>
      <Drawer open={menuOpen} active={active} onClose={closeMenu} />
    </View>
  );
}
