import React from 'react';
import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { radius, space, useTheme, type ToneName } from '@/theme';
import { Badge } from './Badge';

interface BoxProps extends ViewProps {
  gap?: number;
  style?: StyleProp<ViewStyle>;
}

export const Stack = ({ gap = space.md, style, ...rest }: BoxProps) => <View style={[{ gap }, style]} {...rest} />;

export const Row = ({ gap = space.sm, wrap, justify, align = 'center', style, ...rest }: BoxProps & { wrap?: boolean; justify?: ViewStyle['justifyContent']; align?: ViewStyle['alignItems'] }) => (
  <View style={[{ flexDirection: 'row', alignItems: align, gap, justifyContent: justify, flexWrap: wrap ? 'wrap' : 'nowrap' }, style]} {...rest} />
);

export interface CardProps extends BoxProps {
  /** Status pill that sits on the card's top edge, as on the website. */
  pill?: { label: string; tone: ToneName; icon?: LucideIcon; solid?: boolean; right?: boolean };
  padding?: number;
  tone?: ToneName;
}

const PILL_HEIGHT = 24;

export function Card({ children, gap = space.md, padding = space.lg, pill, tone, style, ...rest }: CardProps) {
  const { colors, tones, mode } = useTheme();
  const card = (
    <View
      style={[
        styles.card,
        {
          gap,
          padding,
          backgroundColor: tone ? tones[tone].bg : colors.card,
          borderColor: tone ? tones[tone].border : colors.border,
          shadowColor: colors.shadow,
        },
        // Android draws elevation shadows through translucent backgrounds, so only opaque light cards get one.
        mode === 'light' && !tone && styles.shadow,
        pill && { paddingTop: padding + PILL_HEIGHT / 2 - 2 },
        !pill && style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
  if (!pill) return card;
  // The pill's upper half has its own reserved space, so it can never cover the element above the card.
  return (
    <View style={[{ paddingTop: PILL_HEIGHT / 2 }, style]}>
      {card}
      <View style={[styles.pill, pill.right && { justifyContent: 'flex-end' }]} pointerEvents="none">
        <View style={{ backgroundColor: colors.card, borderRadius: radius.full }}>
          <Badge tone={pill.tone} icon={pill.icon} solid={pill.solid} style={{ height: PILL_HEIGHT }}>{pill.label}</Badge>
        </View>
      </View>
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: colors.borderStrong }, style]} />;
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, borderWidth: 1 },
  shadow: { shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  pill: { position: 'absolute', top: 0, left: space.lg, right: space.lg, flexDirection: 'row' },
});
