import { createHmac, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import type { Request } from 'express';
import { rateLimit } from 'express-rate-limit';

export function authRateLimitKey(request: Request): string {
  const raw = request.get('x-zerify-proxy-client');
  const secret = process.env.BROWSER_PROXY_RATE_LIMIT_SECRET;
  if (raw && secret) {
    const [timestamp, address, signature, ...extra] = raw.split('|');
    if (!extra.length && /^\d{13}$/.test(timestamp) &&
        Math.abs(Date.now() - Number(timestamp)) <= 30_000 &&
        address && signature && isIP(address) && /^[a-f0-9]{64}$/.test(signature)) {
      const path = request.originalUrl.split('?')[0].toLowerCase();
      const expected = createHmac('sha256', secret)
        .update([timestamp, address, request.method, path].join('|')).digest();
      if (timingSafeEqual(Buffer.from(signature, 'hex'), expected)) return address;
    }
  }
  return request.ip ?? request.socket.remoteAddress ?? 'unknown';
}

export function authRateLimits() {
  const limit = (max: number) => rateLimit({
    keyGenerator: authRateLimitKey,
    windowMs: 10 * 60 * 1000, limit: max, standardHeaders: 'draft-7', legacyHeaders: false,
    message: { statusCode: 429, message: 'Too many attempts. Please try again in ten minutes.' },
  });
  return { sendOtp: limit(5), verifyOtp: limit(10), login: limit(30), requestPasswordReset: limit(5), completePasswordReset: limit(10), vipAccess: limit(10) };
}
