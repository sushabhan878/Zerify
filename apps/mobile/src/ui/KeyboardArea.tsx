import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, View, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Keeps its content above the keyboard. React Native's own view only knows its position inside its parent,
 * so below a header it would stop short by the header's height. This one measures where it is on the screen.
 */
export function KeyboardArea({ style, children }: { style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const area = useRef<React.ComponentRef<typeof View>>(null);
  const [top, setTop] = useState(0);
  return (
    <View ref={area} collapsable={false} style={{ flex: 1 }} onLayout={() => area.current?.measureInWindow((_x, y) => setTop(Math.max(0, y || 0)))}>
      <KeyboardAvoidingView behavior="padding" enabled={Platform.OS !== 'web'} keyboardVerticalOffset={top} style={[{ flex: 1 }, style]}>{children}</KeyboardAvoidingView>
    </View>
  );
}

/** True while the keyboard is up. The space kept free for the system's bottom bar is not needed then. */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const shown = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const hidden = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => { shown.remove(); hidden.remove(); };
  }, []);
  return open;
}
