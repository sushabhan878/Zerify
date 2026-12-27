import { Linking } from 'react-native';

export const isWebLink = (url?: string | null): url is string => /^https?:\/\/[^\s]+$/i.test(url || '');

/** Opens a web link outside the app. Anything that is not http(s) is ignored. */
export async function openLink(url?: string | null): Promise<boolean> {
  if (!isWebLink(url)) return false;
  try { await Linking.openURL(url); return true; } catch { return false; }
}
