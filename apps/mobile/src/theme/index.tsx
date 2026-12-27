import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as SystemUI from 'expo-system-ui';
import { prefs } from '@/lib/storage';
import { darkTheme, lightTheme, type Theme } from './tokens';

export * from './tokens';

interface ThemeContextValue extends Theme {
  ready: boolean;
  setMode: (mode: Theme['mode']) => void;
}

const ThemeContext = createContext<ThemeContextValue>({ ...lightTheme, ready: false, setMode: () => undefined });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<Theme['mode']>('light');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void prefs.get('theme').then((stored) => {
      if (stored === 'dark') setModeState('dark');
      setReady(true);
    });
  }, []);

  const theme = mode === 'dark' ? darkTheme : lightTheme;
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(theme.colors.canvas).catch(() => undefined);
  }, [theme]);

  const setMode = useCallback((next: Theme['mode']) => {
    setModeState(next);
    void prefs.set('theme', next);
  }, []);

  const value = useMemo(() => ({ ...theme, ready, setMode }), [theme, ready, setMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
