import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react-native';
import { RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { space, useTheme } from '@/theme';
import { KeyboardArea, useKeyboardOpen } from './KeyboardArea';
import { IconButton } from './Button';
import { Headline, Text } from './Text';

export const CONTENT_MAX_WIDTH = 720;

/** The website's faint purple grid. */
export const GridBackground = React.memo(function GridBackground() {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.canvas }]}>
      <Svg width={width} height={height}>
        <Defs>
          <Pattern id="grid" width={36} height={36} patternUnits="userSpaceOnUse">
            <Path d="M36 0H0V36" fill="none" stroke={colors.grid} strokeWidth={1} />
          </Pattern>
        </Defs>
        <Rect width={width} height={height} fill="url(#grid)" />
      </Svg>
    </View>
  );
});

export interface ScreenProps {
  title?: string;
  highlight?: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  onRefresh?: () => Promise<unknown> | void;
  footer?: React.ReactNode;
  /** False when the child brings its own list. */
  scroll?: boolean;
  scrollRef?: React.Ref<React.ComponentRef<typeof ScrollView>>;
  children?: React.ReactNode;
}

/** Page body: grid background, headline, pull-to-refresh and keyboard handling. */
export function Screen({ title, highlight, subtitle, headerRight, onRefresh, footer, scroll = true, scrollRef, children }: ScreenProps) {
  const { colors } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    try { await onRefresh?.(); } finally { setRefreshing(false); }
  };
  const heading = title ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 }}>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Headline align="left" size={25} highlight={highlight}>{title}</Headline>
        {subtitle ? <Text size={13} color="muted">{subtitle}</Text> : null}
      </View>
      {headerRight}
    </View>
  ) : null;

  return (
    <View style={{ flex: 1 }}>
      <GridBackground />
      <KeyboardArea>
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}
            refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} colors={[colors.accent]} progressBackgroundColor={colors.card} /> : undefined}
          >
            {heading}
            {children}
          </ScrollView>
        ) : children}
        {footer}
      </KeyboardArea>
    </View>
  );
}

/** Bar for screens opened on top of the main tabs. */
export function StackHeader({ title, subtitle, right, left, onBack }: { title: string; subtitle?: string; right?: React.ReactNode; left?: React.ReactNode; onBack?: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const back = onBack || (() => (router.canGoBack() ? router.back() : router.replace('/')));
  return (
    <View style={{ paddingTop: insets.top, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <View style={{ height: 58, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg }}>
        <IconButton icon={ArrowLeft} label="Go back" onPress={back} />
        {left}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text size={15.5} weight="extrabold" lines={1} accessibilityRole="header">{title}</Text>
          {subtitle ? <Text size={11.5} color="muted" lines={1}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
    </View>
  );
}

/** Action bar pinned under the page content. */
export function BottomBar({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  return (
    <View style={{ backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.md + (keyboardOpen ? 0 : insets.bottom) }}>
      <View style={{ width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center', flexDirection: 'row', gap: space.sm }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center', padding: space.lg, paddingBottom: space.xxxl, gap: space.lg },
});
