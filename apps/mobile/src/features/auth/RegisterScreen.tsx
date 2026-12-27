import React, { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { messageOf } from '@/services/api';
import { AuthService, type AuthResult, type Role } from '@/services/auth.service';
import { prefs } from '@/lib/storage';
import { Row, Text, TextLink } from '@/ui';
import { AuthShell } from './AuthShell';
import { CredentialsStep } from './CredentialsStep';
import { ProfileStep, type ProfileDetails } from './ProfileStep';
import { RoleStep } from './RoleStep';

export interface Credentials { name: string; email: string; password: string; verificationToken?: string }

const HEADINGS = {
  1: { badge: 'Join Zerify', title: 'Welcome to', highlight: 'Zerify', subtitle: 'How do you plan to use the platform today? Select your workspace role to get started.' },
  2: { badge: 'Step 1 of 2', title: 'Create Your', highlight: 'Credentials', subtitle: 'Verify your email to protect your account' },
} as const;

export function RegisterScreen() {
  const params = useLocalSearchParams<{ email?: string; name?: string }>();
  const { signIn } = useAuth();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [role, setRole] = useState<Role>('INFLUENCER');
  const [credentials, setCredentials] = useState<Credentials>({ name: params.name || '', email: params.email || '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const finish = async (result: AuthResult, isNew: boolean) => {
    // Read by the home screen, which opens the setup checklist once.
    if (isNew) await prefs.set('show_onboarding', 'true');
    await signIn(result);
  };

  const chooseRole = (next: Role) => {
    setRole(next);
    // A verified code belongs to the role it was requested for.
    setCredentials((current) => ({ ...current, verificationToken: undefined }));
    setError('');
    setStep(2);
  };

  const complete = async (details: ProfileDetails) => {
    setBusy(true);
    setError('');
    const account = { email: credentials.email.trim().toLowerCase(), password: credentials.password, name: credentials.name.trim(), currency: 'INR', verificationToken: credentials.verificationToken };
    try {
      const result = role === 'BRAND'
        ? await AuthService.registerBrand({ ...account, companyName: details.companyName, website: details.website || undefined, budget: details.amount })
        : await AuthService.registerCreator({
            ...account,
            handle: `@${account.name.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'creator'}`,
            category: details.niches[0],
            niches: details.niches,
            minPricePerReel: details.amount,
          });
      await finish(result, true);
    } catch (cause) {
      setError(messageOf(cause, 'Registration failed. Please try again.'));
      setBusy(false);
    }
  };

  const google = async (accessToken: string) => {
    setBusy(true);
    setError('');
    try {
      const result = await AuthService.google({ accessToken, role, action: 'register' });
      if (result.accessToken && result.user) return await finish({ accessToken: result.accessToken, user: result.user }, true);
      setError('Google sign-up could not be completed. Please use your email instead.');
    } catch (cause) {
      setError(messageOf(cause));
    }
    setBusy(false);
  };

  const heading = step === 3
    ? role === 'BRAND'
      ? { badge: 'Step 2 of 2', title: 'Brand & Agency', highlight: 'Profile', subtitle: 'Tell creators about your brand and campaign scope' }
      : { badge: 'Step 2 of 2', title: 'Creator Profile', highlight: 'Details', subtitle: 'Help brands discover your media kit and campaign rates' }
    : HEADINGS[step];
  const back = () => {
    setError('');
    if (step > 1) return setStep((step - 1) as 1 | 2);
    if (router.canGoBack()) router.back();
    else router.replace('/login');
  };

  return (
    <AuthShell
      {...heading}
      onBack={back}
      footer={
        <Row justify="center" gap={6} wrap>
          <Text size={13} color="muted">Already registered?</Text>
          <TextLink title="Sign In to your account" onPress={() => router.dismissTo('/login')} />
        </Row>
      }
    >
      {step === 1 ? <RoleStep onSelect={chooseRole} /> : null}
      {step === 2 ? <CredentialsStep role={role} value={credentials} onChange={setCredentials} busy={busy} error={error} onGoogle={google} onContinue={() => { setError(''); setStep(3); }} /> : null}
      {step === 3 ? <ProfileStep role={role} busy={busy} error={error} onSubmit={complete} /> : null}
    </AuthShell>
  );
}
