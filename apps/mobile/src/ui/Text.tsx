import React from 'react';
import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';
import { fonts, useTheme, type Colors, type FontWeight } from '@/theme';

type NamedColor = 'primary' | 'secondary' | 'muted' | 'accent' | 'danger' | 'white';

export interface TextProps extends RNTextProps {
  size?: number;
  weight?: FontWeight;
  /** A named text colour or any literal colour. */
  color?: NamedColor | (string & {});
  align?: TextStyle['textAlign'];
  lines?: number;
}

const named = (color: string, colors: Colors): string => {
  switch (color) {
    case 'primary': return colors.text;
    case 'secondary': return colors.textSecondary;
    case 'muted': return colors.textMuted;
    case 'accent': return colors.accentText;
    case 'danger': return colors.danger;
    case 'white': return '#FFFFFF';
    default: return color;
  }
};

/** Large system font sizes are honoured up to 20% so text never outgrows its container. */
export const MAX_FONT_SCALE = 1.2;

export function Text({ size = 14, weight = 'regular', color = 'primary', align, lines, style, ...rest }: TextProps) {
  const { colors } = useTheme();
  return (
    <RNText
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      numberOfLines={lines}
      style={[
        {
          fontFamily: fonts[weight],
          fontSize: size,
          lineHeight: Math.round(size * (size >= 20 ? 1.28 : 1.45)),
          color: named(color, colors),
          textAlign: align,
          includeFontPadding: false,
        },
        style,
      ]}
      {...rest}
    />
  );
}

/** The site's small uppercase section label. */
export function Label({ style, size = 10.5, color = 'muted', ...rest }: TextProps) {
  return <Text size={size} weight="extrabold" color={color} style={[{ letterSpacing: 0.8, textTransform: 'uppercase' }, style]} {...rest} />;
}

const mix = (from: string, to: string, ratio: number) => {
  const channel = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);
  const value = (at: number) => Math.round(channel(from, at) + (channel(to, at) - channel(from, at)) * ratio);
  return `rgb(${value(1)},${value(3)},${value(5)})`;
};

/** Colours each letter along the brand gradient, so it wraps and scales like normal text on every platform. */
function GradientWord({ children, stops }: { children: string; stops: readonly string[] }) {
  const letters = Array.from(children);
  return letters.map((letter, index) => {
    const position = (index / Math.max(1, letters.length - 1)) * (stops.length - 1);
    const segment = Math.min(Math.floor(position), stops.length - 2);
    return (
      <RNText key={index} style={{ color: mix(stops[segment], stops[segment + 1], position - segment) }}>
        {letter}
      </RNText>
    );
  });
}

/** Serif headline with an italic gradient highlight, e.g. "Sign in to *Zerify*". */
export function Headline({ children, highlight, size = 28, align = 'center' }: { children: string; highlight?: string; size?: number; align?: TextStyle['textAlign'] }) {
  const { colors, mode } = useTheme();
  const stops = mode === 'dark' ? ['#C084FC', '#F472B6', '#818CF8'] : ['#9333EA', '#DB2777', '#4F46E5'];
  return (
    <RNText
      accessibilityRole="header"
      accessibilityLabel={highlight ? `${children} ${highlight}` : children}
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      style={{ fontFamily: fonts.serif, fontSize: size, lineHeight: Math.round(size * 1.3), color: colors.text, textAlign: align, letterSpacing: -0.4 }}
    >
      {children}
      {highlight ? ' ' : null}
      {highlight ? (
        <RNText style={{ fontFamily: fonts.serifItalic }}>
          <GradientWord stops={stops}>{highlight}</GradientWord>
        </RNText>
      ) : null}
    </RNText>
  );
}
