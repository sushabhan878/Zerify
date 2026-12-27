import React, { useEffect, useState } from 'react';
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import { PlayfairDisplay_600SemiBold } from '@expo-google-fonts/playfair-display/600SemiBold';
import { PlayfairDisplay_600SemiBold_Italic } from '@expo-google-fonts/playfair-display/600SemiBold_Italic';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { CurrencyProvider } from '@/contexts/CurrencyContext';
import { MessagingProvider } from '@/contexts/MessagingContext';
import { OfflineScreen } from '@/features/shell/OfflineScreen';
import { createQueryClient, watchAppFocus } from '@/lib/query';
import { ThemeProvider, useTheme } from '@/theme';
import { ConfirmProvider, ToastHost, ToastProvider } from '@/ui';

void SplashScreen.preventAutoHideAsync();

function Navigator() {
  const { status } = useAuth();
  const { colors, mode, ready } = useTheme();
  const settled = status !== 'loading' && ready;

  // The splash stays up until fonts, theme and session are known, so the first frame is the final one.
  useEffect(() => { if (settled) void SplashScreen.hideAsync(); }, [settled]);
  if (!settled) return null;

  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      {status === 'offline' ? <OfflineScreen /> : (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
          <Stack.Screen name="index" />
          <Stack.Protected guard={status === 'signedIn'}><Stack.Screen name="(app)" /></Stack.Protected>
          <Stack.Protected guard={status === 'signedOut'}><Stack.Screen name="(auth)" /></Stack.Protected>
        </Stack>
      )}
      <ToastHost />
    </>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(createQueryClient);
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    PlayfairDisplay_600SemiBold,
    PlayfairDisplay_600SemiBold_Italic,
  });
  useEffect(watchAppFocus, []);
  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <AuthProvider>
              <CurrencyProvider>
                <MessagingProvider>
                  <ConfirmProvider><Navigator /></ConfirmProvider>
                </MessagingProvider>
              </CurrencyProvider>
            </AuthProvider>
          </ToastProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
