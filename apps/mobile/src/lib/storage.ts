import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'zerify_token';
const isWeb = Platform.OS === 'web';

/** The session token lives in the Keychain / Keystore. The web build is a developer preview and uses the tab's session. */
export const tokenStorage = {
  async get(): Promise<string | null> {
    if (isWeb) return globalThis.sessionStorage?.getItem(TOKEN_KEY) ?? null;
    // An unreadable keystore entry (for example after a restore to a new phone) means signed out, not a crash.
    return SecureStore.getItemAsync(TOKEN_KEY).catch(() => null);
  },
  async set(token: string): Promise<void> {
    if (isWeb) return globalThis.sessionStorage?.setItem(TOKEN_KEY, token);
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  },
  async clear(): Promise<void> {
    if (isWeb) return globalThis.sessionStorage?.removeItem(TOKEN_KEY);
    await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => undefined);
  },
};

/** Small, non-sensitive preferences. A failed read or write never blocks the app. */
export const prefs = {
  get: (key: string) => AsyncStorage.getItem(`zerify_${key}`).catch(() => null),
  set: (key: string, value: string) => AsyncStorage.setItem(`zerify_${key}`, value).catch(() => undefined),
  remove: (key: string) => AsyncStorage.removeItem(`zerify_${key}`).catch(() => undefined),
};
