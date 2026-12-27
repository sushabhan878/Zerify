import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChevronRight, Circle, Sparkles, X } from 'lucide-react-native';
import { router, type Href } from 'expo-router';
import { Pressable } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/contexts/useProfile';
import { useApi } from '@/lib/query';
import { prefs } from '@/lib/storage';
import { ProfileService, type OnboardingProgress } from '@/services/profile.service';
import { space, useTheme } from '@/theme';
import { Badge, Button, Card, IconButton, IconTile, ProgressBar, Row, Stack, Text } from '@/ui';

export function setupSteps(progress?: OnboardingProgress): { label: string; done: boolean; href: Href }[] {
  if (progress?.role === 'BRAND') {
    return [
      { label: 'Add your company details', done: progress.profileReady, href: '/settings' },
      { label: 'Publish your first campaign', done: !!progress.firstCampaignPublished, href: '/campaigns' },
    ];
  }
  if (progress?.role === 'INFLUENCER') {
    return [
      { label: 'Set your creator handle and niches', done: progress.profileReady, href: { pathname: '/settings', params: { tab: 'creator' } } },
      { label: 'Connect a social account', done: !!progress.socialConnected, href: { pathname: '/settings', params: { tab: 'social' } } },
      { label: 'Apply to your first campaign', done: !!progress.firstApplicationSubmitted, href: '/discover' },
    ];
  }
  return [];
}

export const useSetup = () => {
  const query = useApi(['onboarding'], ProfileService.onboarding);
  const steps = setupSteps(query.data);
  return { query, steps, done: steps.filter((step) => step.done).length };
};

export function SetupSteps() {
  const { colors } = useTheme();
  const { steps } = useSetup();
  return (
    <>
      {steps.map((step) => {
        const Icon = step.done ? CheckCircle2 : Circle;
        return (
          <Pressable key={step.label} accessibilityRole="button" accessibilityLabel={`${step.label}, ${step.done ? 'complete' : 'not complete'}`} onPress={() => router.navigate(step.href)} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Icon size={20} color={step.done ? '#10B981' : colors.placeholder} />
            <Text size={14} weight="semibold" color={step.done ? 'muted' : 'primary'} style={{ flex: 1 }}>{step.label}</Text>
            <ChevronRight size={17} color={colors.placeholder} />
          </Pressable>
        );
      })}
    </>
  );
}

/** The website's "Complete Profile Setup" banner. Hidden once the profile is at 80%, or for this account after closing it. */
export function ProfileBanner() {
  const { user } = useAuth();
  const profile = useProfile();
  const key = `profile_banner_closed_${user?.id}`;
  // Starts hidden, so it never appears first and then pops away.
  const [closed, setClosed] = useState(true);
  useEffect(() => { let current = true; void prefs.get(key).then((value) => { if (current) setClosed(value === 'true'); }); return () => { current = false; }; }, [key]);
  const percent = profile.data?.completionPercentage;
  if (closed || percent === undefined || percent >= 80) return null;
  return (
    <Card tone="purple">
      <Row gap={space.md} align="flex-start">
        <IconTile icon={Sparkles} />
        <Stack gap={5} style={{ flex: 1, minWidth: 0 }}>
          <Row wrap gap={8}><Text size={14.5} weight="extrabold">Complete your profile</Text><Badge size="sm" tone="purple">{`${percent}% complete`}</Badge></Row>
          <Text size={12.5} color="secondary">{user?.role === 'BRAND' ? 'Creators check who you are before they pitch.' : 'Brands look at your profile before they hire.'}</Text>
        </Stack>
        <IconButton icon={X} size={34} iconSize={16} bordered={false} label="Hide this banner" onPress={() => { setClosed(true); void prefs.set(key, 'true'); }} />
      </Row>
      <ProgressBar value={percent} />
      <Button size="sm" title="Complete profile" onPress={() => router.navigate('/settings')} style={{ alignSelf: 'flex-start' }} />
    </Card>
  );
}
