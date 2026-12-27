import React from 'react';
import { View } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { space } from '@/theme';
import { ErrorState, GridBackground } from '@/ui';

export function OfflineScreen() {
  const { retry } = useAuth();
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: space.lg }}>
      <GridBackground />
      <ErrorState message="Zerify could not be reached. Check your internet connection and try again." onRetry={retry} />
    </View>
  );
}
