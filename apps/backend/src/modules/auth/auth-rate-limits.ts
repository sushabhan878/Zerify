import { rateLimit } from 'express-rate-limit';

export function authRateLimits() {
  const limit = (max: number) => rateLimit({
    windowMs: 10 * 60 * 1000, limit: max, standardHeaders: 'draft-7', legacyHeaders: false,
    message: { statusCode: 429, message: 'Too many attempts. Please try again in ten minutes.' },
  });
  return { sendOtp: limit(5), verifyOtp: limit(10), login: limit(30), requestPasswordReset: limit(5), completePasswordReset: limit(10), vipAccess: limit(10) };
}
