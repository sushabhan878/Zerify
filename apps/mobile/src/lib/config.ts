const trimSlash = (value: string) => value.replace(/\/+$/, '');

/** Values are inlined at build time, so each one must be read as a full `process.env.EXPO_PUBLIC_*` expression. */
export const API_URL = trimSlash(process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api/v1');
export const WS_URL = trimSlash(process.env.EXPO_PUBLIC_WS_URL || API_URL.replace(/\/api\/v1$/, ''));
export const WEB_URL = trimSlash(process.env.EXPO_PUBLIC_WEB_URL || 'http://localhost:3000');

/** Test payments are opt-in; a production build never falls back to them. */
export const IS_SANDBOX =
  process.env.EXPO_PUBLIC_PAYMENT_ENV === 'sandbox' || (__DEV__ && process.env.EXPO_PUBLIC_PAYMENT_ENV !== 'production');

/** Google needs one OAuth client per platform; the button is hidden where none is set. */
export const GOOGLE_CLIENT_IDS = {
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || undefined,
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || undefined,
  androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || undefined,
};
export const GOOGLE_ENABLED: Record<string, boolean> = {
  web: !!GOOGLE_CLIENT_IDS.webClientId,
  ios: !!GOOGLE_CLIENT_IDS.iosClientId,
  android: !!GOOGLE_CLIENT_IDS.androidClientId,
};
