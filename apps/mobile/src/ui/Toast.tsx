import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import Animated, { SlideInUp, SlideOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, space, useTheme, type ToneName } from '@/theme';
import { Text } from './Text';

type ToastKind = 'success' | 'error' | 'info';
interface ToastState { id: number; kind: ToastKind; message: string }
interface ToastApi { success: (message: string) => void; error: (message: string) => void; info: (message: string) => void }

const ToastContext = createContext<{ toast: ToastState | null; dismiss: () => void; api: ToastApi } | null>(null);
const LOOK: Record<ToastKind, { tone: ToneName; icon: typeof Info }> = {
  success: { tone: 'emerald', icon: CheckCircle2 },
  error: { tone: 'rose', icon: AlertCircle },
  info: { tone: 'purple', icon: Info },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const counter = useRef(0);
  const dismiss = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(dismiss, toast.kind === 'error' ? 5500 : 3500);
    return () => clearTimeout(timer);
  }, [toast, dismiss]);

  const value = useMemo(() => {
    const show = (kind: ToastKind) => (message: string) => setToast({ id: ++counter.current, kind, message });
    return { toast, dismiss, api: { success: show('success'), error: show('error'), info: show('info') } };
  }, [toast, dismiss]);

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

/** Floats above content without moving it, and slides rather than fades so nothing shows through. Also rendered inside sheets, because a native modal covers the app root. */
export function ToastHost() {
  const context = useContext(ToastContext);
  const insets = useSafeAreaInsets();
  const { colors, tones } = useTheme();
  const toast = context?.toast;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + space.sm, left: space.lg, right: space.lg, alignItems: 'center' }}>
      {toast ? (
        <Animated.View key={toast.id} entering={SlideInUp.duration(220)} exiting={SlideOutUp.duration(180)} style={{ width: '100%', maxWidth: 480 }}>
          <Pressable
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            onPress={context.dismiss}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: tones[LOOK[toast.kind].tone].border, backgroundColor: colors.card, shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 8 }}
          >
            {React.createElement(LOOK[toast.kind].icon, { size: 19, color: tones[LOOK[toast.kind].tone].solid })}
            <Text size={13} weight="semibold" lines={4} style={{ flex: 1 }}>{toast.message}</Text>
          </Pressable>
        </Animated.View>
      ) : null}
    </View>
  );
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context.api;
}
