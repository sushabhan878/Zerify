import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, KeyRound, Lock, Mail, ShieldCheck, User } from 'lucide-react-native';
import { messageOf } from '@/services/api';
import { AuthService, type Role } from '@/services/auth.service';
import { space } from '@/theme';
import { Badge, Button, Input, Notice, Row, Stack, Text, TextLink, useToast } from '@/ui';
import { isPublicEmail } from '@/utils/email-validator';
import { GoogleButton } from './GoogleButton';
import type { Credentials } from './RegisterScreen';

interface CredentialsStepProps {
  role: Role;
  value: Credentials;
  onChange: (value: Credentials) => void;
  busy: boolean;
  error: string;
  onGoogle: (accessToken: string) => void;
  onContinue: () => void;
}

const RESEND_SECONDS = 60;

export function credentialsProblem(role: Role, { name, email, password }: Credentials): string | null {
  if (!name.trim()) return 'Please enter your name.';
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Please enter a valid email address.';
  if (role === 'BRAND' && isPublicEmail(email.trim())) return 'Brands must register using an official work email (example: manager@zerify.in).';
  if (password.length < 6) return 'Password must be at least 6 characters.';
  return null;
}

export function CredentialsStep({ role, value, onChange, busy, error, onGoogle, onContinue }: CredentialsStepProps) {
  const toast = useToast();
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string>();
  const [countdown, setCountdown] = useState(0);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState('');
  const verified = !!value.verificationToken;
  const email = value.email.trim().toLowerCase();
  const set = (patch: Partial<Credentials>) => { setProblem(''); onChange({ ...value, ...patch }); };

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const run = async (task: () => Promise<void>) => {
    const invalid = credentialsProblem(role, value);
    if (invalid) return setProblem(invalid);
    setProblem('');
    setWorking(true);
    try { await task(); } catch (cause) { setProblem(messageOf(cause)); } finally { setWorking(false); }
  };
  const sendCode = () => run(async () => {
    const result = await AuthService.sendOtp(email, role);
    setCodeSent(true);
    setCode('');
    setCountdown(RESEND_SECONDS);
    setDevCode(__DEV__ ? result.devCode : undefined);
    toast.success(`Verification code sent to ${email}`);
  });
  const confirm = () => run(async () => {
    const { verificationToken } = await AuthService.verifyOtp(email, code);
    onChange({ ...value, verificationToken });
    setCodeSent(false);
    toast.success('Email verified');
  });
  const next = () => {
    const invalid = credentialsProblem(role, value);
    if (invalid) setProblem(invalid); else onContinue();
  };

  return (
    <Stack gap={space.lg}>
      {problem || error ? <Notice tone="rose">{problem || error}</Notice> : role === 'BRAND' ? <Notice icon={ShieldCheck}>Brands must register using an official work email, for example manager@zerify.in.</Notice> : null}
      <Input label="Your Name" icon={User} value={value.name} onChangeText={(name) => set({ name })} placeholder="e.g. Jane Doe" autoComplete="name" returnKeyType="next" />
      <Input
        label={role === 'BRAND' ? 'Official Work Email' : 'Email Address'}
        right={verified ? <Badge size="sm" tone="emerald" icon={CheckCircle2}>Verified</Badge> : undefined}
        icon={Mail}
        value={value.email}
        onChangeText={(next) => { setCodeSent(false); set({ email: next }); }}
        editable={!verified}
        placeholder={role === 'BRAND' ? 'manager@zerify.in' : 'jane@creator.com'}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        suffix={verified ? <TextLink title="Change" size={12} onPress={() => set({ verificationToken: undefined })} /> : undefined}
      />
      <Input label="Set Password" icon={Lock} value={value.password} onChangeText={(password) => set({ password })} placeholder="At least 6 characters" secureTextEntry autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" />
      {codeSent && !verified ? (
        <Stack gap={space.sm}>
          <Input label="6-digit verification code" icon={KeyRound} value={code} onChangeText={(text) => setCode(text.replace(/\D/g, '').slice(0, 6))} placeholder="••••••" keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} hint={`Sent to ${email}`} />
          <Row justify="space-between" wrap>
            <Text size={12} color="muted">Didn't receive the code?</Text>
            {countdown > 0 ? <Text size={12} weight="bold" color="muted">Resend in {countdown}s</Text> : <TextLink title="Resend code" size={12} onPress={sendCode} />}
          </Row>
          {devCode ? <TextLink title={`Dev code: ${devCode} (tap to fill)`} size={12} onPress={() => setCode(devCode)} /> : null}
        </Stack>
      ) : null}
      {verified ? <Button size="lg" title="Continue to Profile Details" iconRight={ArrowRight} onPress={next} />
        : codeSent ? <Button size="lg" title="Confirm Code" icon={CheckCircle2} loading={working} disabled={code.length !== 6} onPress={confirm} />
          : <Button size="lg" title="Verify Email" icon={Mail} loading={working} onPress={sendCode} />}
      <GoogleButton label="Continue with Google" divider="Or quick signup" loading={busy || working} onToken={onGoogle} />
    </Stack>
  );
}
