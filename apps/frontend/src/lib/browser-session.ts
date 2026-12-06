export const SESSION_COOKIE = 'zerify_browser_session';
export const SESSION_SCOPE_COOKIE = 'zerify_session_scope';

export function browserSessionScope(): string {
  if (typeof document === 'undefined') return '';
  return document.cookie.match(/(?:^|;\s*)zerify_session_scope=([a-f0-9-]{36})(?:;|$)/i)?.[1] ?? '';
}

export function clearLegacyCredentials(): void {
  try {
    localStorage.removeItem('zerify_token');
    localStorage.removeItem('token');
  } catch {
    // Storage can be disabled by the browser.
  }
  document.cookie = 'zerify_token=; path=/; max-age=0; SameSite=Lax';
  document.cookie = 'token=; path=/; max-age=0; SameSite=Lax';
}
