import React, { useEffect, useRef } from 'react';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { Platform, Pressable } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { GOOGLE_CLIENT_IDS, GOOGLE_ENABLED } from '@/lib/config';
import { radius, space, useTheme } from '@/theme';
import { Divider, Label, Row, Stack, Text, useToast } from '@/ui';

WebBrowser.maybeCompleteAuthSession();

const GoogleMark = () => (
  <Svg width={18} height={18} viewBox="0 0 24 24">
    <Path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
    <Path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
    <Path fill="#FBBC05" d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.18a11 11 0 0 0 0 9.86l3.66-2.84z" />
    <Path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.97 10.97 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
  </Svg>
);

interface GoogleButtonProps { label: string; divider: string; loading?: boolean; onToken: (accessToken: string) => void }

function Enabled({ label, divider, loading, onToken }: GoogleButtonProps) {
  const { colors } = useTheme();
  const toast = useToast();
  const [request, response, prompt] = Google.useAuthRequest({ ...GOOGLE_CLIENT_IDS, scopes: ['openid', 'email', 'profile'] });
  const handler = useRef(onToken);
  useEffect(() => { handler.current = onToken; });

  useEffect(() => {
    if (response?.type === 'success') {
      const token = response.authentication?.accessToken;
      if (token) handler.current(token);
    } else if (response?.type === 'error') toast.error('Google sign-in failed. Please use your email and password.');
  }, [response, toast]);

  return (
    <Stack gap={space.lg}>
      <Row gap={space.md}><Divider style={{ flex: 1 }} /><Label>{divider}</Label><Divider style={{ flex: 1 }} /></Row>
      <Pressable accessibilityRole="button" disabled={!request || loading} onPress={() => void prompt()} style={({ pressed }) => ({ height: 50, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.card, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, opacity: !request || loading ? 0.6 : pressed ? 0.8 : 1 })}>
        <GoogleMark />
        <Text size={14} weight="bold">{label}</Text>
      </Pressable>
    </Stack>
  );
}

/** Shown only when this platform has a Google client ID, so nobody taps a button that cannot work. */
export function GoogleButton(props: GoogleButtonProps) {
  return GOOGLE_ENABLED[Platform.OS] ? <Enabled {...props} /> : null;
}
