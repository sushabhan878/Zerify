import React, { useState } from 'react';
import { ArrowRight, Lock, Mail } from 'lucide-react-native';
import { router } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { messageOf } from '@/services/api';
import { AuthService, type GoogleResult } from '@/services/auth.service';
import { space } from '@/theme';
import { Button, Input, Notice, Row, Stack, Text, TextLink } from '@/ui';
import { AuthShell } from './AuthShell';
import { GoogleButton } from './GoogleButton';

export function LoginScreen() {
  const { signIn, expired } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'email' | 'google' | null>(null);
  const [error, setError] = useState('');

  const run = async (kind: 'email' | 'google', request: () => Promise<GoogleResult>) => {
    setError('');
    setBusy(kind);
    try {
      const result = await request();
      if (result.requiresRegistration && result.googleProfile) {
        router.push({ pathname: '/register', params: { email: result.googleProfile.email, name: result.googleProfile.name || '' } });
      } else if (result.accessToken && result.user) {
        await signIn({ accessToken: result.accessToken, user: result.user });
      } else setError('Sign in failed. Please try again.');
    } catch (cause) {
      setError(messageOf(cause, 'Sign in failed. Please try again.'));
    } finally {
      setBusy(null);
    }
  };

  const submit = () => {
    if (!email.trim() || !password) return setError('Please enter both email and password.');
    void run('email', () => AuthService.login(email.trim(), password));
  };

  return (
    <AuthShell
      badge="Secure Member Portal"
      title="Sign in to"
      highlight="Zerify"
      subtitle="Enter your credentials to access your account dashboard"
      footer={
        <Row justify="center" gap={6} wrap>
          <Text size={13} color="muted">Don't have an account yet?</Text>
          <TextLink title="Create an Account" onPress={() => router.push('/register')} />
        </Row>
      }
    >
      <Stack gap={space.lg}>
        {error ? <Notice tone="rose">{error}</Notice> : expired ? <Notice tone="amber">Your session has ended. Please sign in again.</Notice> : null}
        <Input label="Email Address" icon={Mail} value={email} onChangeText={setEmail} placeholder="user@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="username" returnKeyType="next" />
        <Input label="Password" right={<TextLink title="Forgot password?" size={12} onPress={() => router.push('/forgot-password')} />} icon={Lock} value={password} onChangeText={setPassword} placeholder="••••••••••••" secureTextEntry autoCapitalize="none" autoComplete="current-password" textContentType="password" returnKeyType="go" onSubmitEditing={submit} />
        <Button size="lg" title="Sign In to Dashboard" iconRight={ArrowRight} loading={busy === 'email'} disabled={busy === 'google'} onPress={submit} />
        <GoogleButton label="Sign in with Google" divider="Or continue with" loading={busy !== null} onToken={(accessToken) => void run('google', () => AuthService.google({ accessToken, action: 'login' }))} />
      </Stack>
    </AuthShell>
  );
}
