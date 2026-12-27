import React, { useEffect } from 'react';
import { AlertCircle, CloudOff, Info, type LucideIcon } from 'lucide-react-native';
import { View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { radius, space, useTheme, type ToneName } from '@/theme';
import { Button } from './Button';
import { Card, Stack } from './layout';
import { Text } from './Text';

export function Skeleton({ width = '100%', height = 14, round = 8, style }: { width?: DimensionValue; height?: number; round?: number; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const opacity = useSharedValue(1);
  useEffect(() => { opacity.value = withRepeat(withTiming(0.45, { duration: 750 }), -1, true); }, [opacity]);
  const pulse = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ width, height, borderRadius: round, backgroundColor: colors.skeleton }, style, pulse]} />;
}

/** Placeholder cards with roughly the same height as the real ones, so loading content does not jump. */
export function SkeletonCards({ count = 3, height = 180 }: { count?: number; height?: number }) {
  return (
    <Stack gap={space.md} accessibilityLabel="Loading">
      {Array.from({ length: count }, (_, index) => (
        <Card key={index} style={{ height }}>
          <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
            <Skeleton width={44} height={44} round={14} />
            <Stack gap={8} style={{ flex: 1 }}><Skeleton width="70%" /><Skeleton width="45%" height={11} /></Stack>
          </View>
          {height > 130 ? <Skeleton height={height - 118} round={12} /> : null}
        </Card>
      ))}
    </Stack>
  );
}

interface EmptyProps { icon?: LucideIcon; title: string; message?: string; action?: { title: string; onPress: () => void }; tone?: ToneName }

export function EmptyState({ icon: Icon = Info, title, message, action, tone = 'purple' }: EmptyProps) {
  const { tones } = useTheme();
  return (
    <Card style={{ alignItems: 'center', paddingVertical: space.xxxl }} gap={space.sm}>
      <View style={{ width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1, backgroundColor: tones[tone].bg, borderColor: tones[tone].border, marginBottom: 4 }}>
        <Icon size={26} color={tones[tone].text} />
      </View>
      <Text size={16} weight="extrabold" align="center">{title}</Text>
      {message ? <Text size={13} color="muted" align="center" style={{ maxWidth: 320 }}>{message}</Text> : null}
      {action ? <Button title={action.title} onPress={action.onPress} size="md" style={{ marginTop: space.sm }} /> : null}
    </Card>
  );
}

export const ErrorState = ({ message, onRetry }: { message: string; onRetry?: () => void }) => (
  <EmptyState icon={CloudOff} tone="rose" title="Could not load this" message={message} action={onRetry ? { title: 'Try again', onPress: onRetry } : undefined} />
);

export function Notice({ children, title, tone = 'purple', icon: Icon = tone === 'rose' ? AlertCircle : Info, action }: { children?: React.ReactNode; title?: string; tone?: ToneName; icon?: LucideIcon; action?: React.ReactNode }) {
  const palette = useTheme().tones[tone];
  return (
    <View accessibilityRole={tone === 'rose' ? 'alert' : undefined} style={{ flexDirection: 'row', gap: 10, padding: 13, borderRadius: radius.md, borderWidth: 1, backgroundColor: palette.bg, borderColor: palette.border }}>
      <Icon size={17} color={palette.text} style={{ marginTop: 1 }} />
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        {title ? <Text size={13} weight="bold" color={palette.text}>{title}</Text> : null}
        {typeof children === 'string' ? <Text size={12.5} color={palette.text}>{children}</Text> : children}
        {action}
      </View>
    </View>
  );
}

export function ProgressBar({ value, tone = 'purple', height = 7 }: { value: number; tone?: ToneName; height?: number }) {
  const { colors, tones } = useTheme();
  const percent = Math.max(0, Math.min(100, value));
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(percent) }} style={{ height, borderRadius: height, backgroundColor: colors.muted, overflow: 'hidden' }}>
      <View style={{ width: `${percent}%`, height, borderRadius: height, backgroundColor: tones[tone].solid }} />
    </View>
  );
}
