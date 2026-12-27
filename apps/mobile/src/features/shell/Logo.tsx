import React from 'react';
import { Image } from 'expo-image';
import { Row, Text } from '@/ui';

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <Row gap={8} accessibilityLabel="Zerify">
      <Image source={require('@assets/images/favicon.png')} style={{ width: size, height: size }} contentFit="contain" />
      <Text size={size * 0.68} weight="extrabold" style={{ letterSpacing: -0.4 }}>Zerify</Text>
    </Row>
  );
}
