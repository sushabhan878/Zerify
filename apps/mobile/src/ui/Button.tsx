import React from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { gradients, radius, useTheme, type ToneName } from '@/theme';
import { Text } from './Text';

type Variant = 'primary' | 'solid' | 'outline' | 'soft' | 'ghost' | 'danger' | 'success';

export interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
  icon?: LucideIcon;
  iconRight?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  tone?: ToneName;
  /** Grow to fill the row. */
  flex?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const SIZES = {
  sm: { height: 36, padding: 12, font: 12, icon: 14, radius: 10 },
  md: { height: 44, padding: 16, font: 13, icon: 16, radius: radius.md },
  lg: { height: 52, padding: 20, font: 14.5, icon: 18, radius: radius.lg },
};

export function Button({ title, onPress, variant = 'primary', size = 'md', icon: Icon, iconRight: IconRight, loading, disabled, tone = 'purple', flex, style, accessibilityLabel }: ButtonProps) {
  const { colors, tones } = useTheme();
  const metrics = SIZES[size];
  const palette = tones[variant === 'danger' ? 'rose' : variant === 'success' ? 'emerald' : tone];
  const filled = variant === 'primary' || variant === 'solid' || variant === 'danger' || variant === 'success';
  const color = filled ? '#FFFFFF' : variant === 'outline' ? colors.text : palette.text;
  const inactive = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      hitSlop={size === 'sm' ? 4 : 0}
      style={({ pressed }) => [
        {
          height: metrics.height,
          borderRadius: metrics.radius,
          paddingHorizontal: metrics.padding,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          borderWidth: variant === 'outline' || variant === 'soft' ? 1 : 0,
          borderColor: variant === 'soft' ? palette.border : colors.borderStrong,
          backgroundColor: variant === 'primary' || variant === 'ghost' ? 'transparent' : variant === 'outline' ? colors.card : variant === 'soft' ? palette.bg : palette.solid,
        },
        flex && { flex: 1, minWidth: 0, paddingHorizontal: Math.min(metrics.padding, 10) },
        style,
      ]}
    >
      {variant === 'primary' ? <LinearGradient colors={[...gradients.brand]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} /> : null}
      {/* The label keeps its space while loading, so the button never changes size. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, opacity: loading ? 0 : 1, maxWidth: '100%' }}>
        {Icon ? <Icon size={metrics.icon} color={color} strokeWidth={2.2} /> : null}
        <Text size={metrics.font} weight="bold" color={color} lines={1} style={{ flexShrink: 1 }}>{title}</Text>
        {IconRight ? <IconRight size={metrics.icon} color={color} strokeWidth={2.2} /> : null}
      </View>
      {loading ? <ActivityIndicator size="small" color={color} style={StyleSheet.absoluteFill} /> : null}
    </Pressable>
  );
}

export function IconButton({ icon: Icon, label, onPress, size = 40, iconSize = 18, color, bordered = true, active, tone = 'purple', disabled }: {
  icon: LucideIcon; label: string; onPress?: () => void; size?: number; iconSize?: number; color?: string; bordered?: boolean; active?: boolean; tone?: ToneName; disabled?: boolean;
}) {
  const { colors, tones } = useTheme();
  const palette = tones[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size >= 40 ? radius.md : 10,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: bordered ? 1 : 0,
        borderColor: active ? palette.border : colors.border,
        backgroundColor: active ? palette.bg : bordered ? colors.card : 'transparent',
        opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
      })}
    >
      <Icon size={iconSize} color={color || (active ? palette.text : colors.textSecondary)} strokeWidth={2.1} />
    </Pressable>
  );
}

export function TextLink({ title, onPress, size = 13, color = 'accent' }: { title: string; onPress?: () => void; size?: number; color?: string }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={10} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      <Text size={size} weight="bold" color={color}>{title}</Text>
    </Pressable>
  );
}
