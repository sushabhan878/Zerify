import { API_URL } from '@/lib/config';

const ORIGIN = API_URL.replace(/\/api\/v1$/, '');

/** Absolute, safe image address, or `undefined` when there is nothing to show. */
export function mediaUrl(uri?: string | null): string | undefined {
  if (!uri) return undefined;
  if (/^(https?:|data:image\/|file:|blob:|content:|ph:)/i.test(uri)) {
    // The avatar placeholder service returns SVG by default; phones render its PNG version.
    return uri.replace(/^(https:\/\/api\.dicebear\.com\/[^/]+\/[^/]+)\/svg/, '$1/png');
  }
  return uri.startsWith('/') ? `${ORIGIN}${uri}` : undefined;
}
