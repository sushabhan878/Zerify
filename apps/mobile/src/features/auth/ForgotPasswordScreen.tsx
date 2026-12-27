import React, { useState } from 'react';
import { Mail, MailCheck } from 'lucide-react-native';
import { router } from 'expo-router';
import { messageOf } from '@/services/api';
import { AuthService } from '@/services/auth.service';
import { space } from '@/theme';
import { Button, Input, Notice, Stack } from '@/ui';
import { AuthShell } from './AuthShell';

export function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState('');
  const [error, setError] = useState('');
  const back = () => (router.canGoBack() ? router.back() : router.replace('/login'));

  const submit = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Please enter a valid email address.');
    setError('');
    setLoading(true);
    try {
      const result = await AuthService.requestPasswordReset(email.trim());
      setSent(result?.message || 'If an account exists for this email, a reset link is on its way.');
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell badge="Account Recovery" title="Reset your" highlight="Password" subtitle="We will email you a secure link to choose a new password" onBack={back}>
      <Stack gap={space.lg}>
        {error ? <Notice tone="rose">{error}</Notice> : null}
        {sent ? <Notice tone="emerald" icon={MailCheck} title="Check your inbox">{sent}</Notice> : null}
        <Input label="Email Address" icon={Mail} value={email} onChangeText={setEmail} placeholder="user@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" returnKeyType="send" onSubmitEditing={submit} />
        <Button size="lg" title={sent ? 'Send the link again' : 'Send reset link'} loading={loading} onPress={submit} />
        <Button variant="ghost" title="Back to sign in" onPress={back} />
      </Stack>
    </AuthShell>
  );
}
