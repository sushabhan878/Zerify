import { Stack } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/theme';

export const unstable_settings = { anchor: '(tabs)' };

export default function AppLayout() {
  const { colors } = useTheme();
  const { isBrand } = useAuth();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Protected guard={isBrand}>
        <Stack.Screen name="manage/[id]" />
        <Stack.Screen name="collab/[id]" />
        <Stack.Screen name="campaign-form" />
      </Stack.Protected>
      <Stack.Protected guard={!isBrand}>
        <Stack.Screen name="workspace/[id]" />
        <Stack.Screen name="company/[id]" />
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
    </Stack>
  );
}
