import React from 'react';
import { router } from 'expo-router';
import { View } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { messageOf } from '@/services/api';
import { useTheme } from '@/theme';
import { Button, Card, ErrorState, ProgressBar, Screen, SkeletonCards, StackHeader, Text } from '@/ui';
import { SetupSteps, useSetup } from './SetupChecklist';

export function OnboardingScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { query, steps, done } = useSetup();
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <StackHeader title="Set up your workspace" />
      <Screen title="Welcome" highlight={user?.name?.split(' ')[0]} subtitle="A few steps to get the most out of Zerify" onRefresh={() => query.refetch()}>
        {query.data ? (
          <Card>
            <Text size={13} color="muted">{`${done} of ${steps.length} steps complete`}</Text>
            <ProgressBar value={steps.length ? (done / steps.length) * 100 : 0} />
            <SetupSteps />
          </Card>
        ) : query.isError ? <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} /> : <SkeletonCards count={1} height={230} />}
        <Button size="lg" title="Go to dashboard" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </Screen>
    </View>
  );
}
