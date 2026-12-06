const DEFAULT_DEV_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3001',
  'http://localhost:3002',
  'http://127.0.0.1:3002',
  'http://localhost:3003',
  'http://127.0.0.1:3003',
];

/**
 * Resolves explicit browser origins permitted for CORS / WebSocket handshakes.
 */
export function getAllowedCorsOrigins(): string[] {
  const configured = [
    process.env.FRONTEND_URL,
    process.env.LANDING_URL,
    process.env.ADMIN_URL,
    ...(process.env.ALLOWED_ORIGINS || '').split(','),
  ]
    .map((origin) => origin?.trim().replace(/\/+$/, ''))
    .filter((origin): origin is string => Boolean(origin));

  const defaults = process.env.NODE_ENV === 'production' ? [] : DEFAULT_DEV_ORIGINS;
  return Array.from(new Set([...configured, ...defaults]));
}

/**
 * Checks whether an Origin header is permitted by the active CORS allowlist.
 */
export function isAllowedCorsOrigin(origin?: string): boolean {
  if (!origin) return true;
  const normalized = origin.trim().replace(/\/+$/, '');
  const allowed = getAllowedCorsOrigins();
  if (allowed.length === 0) return false;
  return allowed.includes(normalized);
}
