import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, space, useTheme } from '@/theme';
import { IconButton } from './Button';
import { KeyboardArea, useKeyboardOpen } from './KeyboardArea';
import { Text } from './Text';

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  /** Buttons that stay visible below the scrolling content. */
  footer?: React.ReactNode;
  /** While true the sheet cannot be dismissed, e.g. during a payment. */
  locked?: boolean;
  /** Use the full height straight away, for long or searchable content. */
  tall?: boolean;
  scroll?: boolean;
  children?: React.ReactNode;
}

const OPEN_MS = 260;
const CLOSE_MS = 200;

/** The sheet itself. The dark layer fades while only the panel slides. `overlay` is drawn above it, in the same native window. */
export function BaseSheet({ open, onClose, title, subtitle, footer, locked, tall, scroll = true, children, overlay }: SheetProps & { overlay?: React.ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = useKeyboardOpen() ? 0 : insets.bottom;
  const { height } = useWindowDimensions();
  const maxHeight = height - insets.top - 24;
  const close = () => { if (!locked) onClose(); };

  // Stays on screen until it has slid away.
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(open ? 1 : 0, { duration: open ? OPEN_MS : CLOSE_MS, easing: open ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic) });
    if (open) return;
    const timer = setTimeout(() => setMounted(false), CLOSE_MS);
    return () => clearTimeout(timer);
  }, [open, progress]);
  const layer = useAnimatedStyle(() => ({ opacity: progress.value }));
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.value) * maxHeight }] }));

  return (
    <Modal visible={mounted} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <KeyboardArea style={[styles.root, { paddingTop: insets.top + space.xs }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }, layer]}><Pressable accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={close} /></Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border, maxHeight }, tall && { height: maxHeight }, slide]}
        >
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text size={17} weight="extrabold" lines={2} accessibilityRole="header">{title}</Text>
              {subtitle ? <Text size={12.5} color="muted" lines={3}>{subtitle}</Text> : null}
            </View>
            <IconButton icon={X} label="Close" onPress={close} size={36} disabled={locked} />
          </View>
          {scroll ? (
            <ScrollView keyboardShouldPersistTaps="handled" style={tall ? { flex: 1 } : { flexShrink: 1 }} contentContainerStyle={[styles.body, !footer && { paddingBottom: space.xl + bottom }]}>
              {children}
            </ScrollView>
          ) : (
            <View style={{ flex: 1, minHeight: 0 }}>{children}</View>
          )}
          {footer ? <View style={[styles.footer, { borderTopColor: colors.border, paddingBottom: space.md + bottom }]}>{footer}</View> : null}
        </Animated.View>
      </KeyboardArea>
      {open ? overlay : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  sheet: { flexShrink: 1, width: '100%', maxWidth: 640, alignSelf: 'center', borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl, borderWidth: 1, borderBottomWidth: 0, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingHorizontal: space.xl, paddingTop: space.xl, paddingBottom: space.md, borderBottomWidth: 1 },
  body: { paddingHorizontal: space.xl, paddingTop: space.lg, paddingBottom: space.xl, gap: space.lg },
  footer: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.xl, paddingTop: space.md, borderTopWidth: 1 },
});
