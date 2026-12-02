import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map } from 'rxjs/operators';

/** Strip persisted credentials at the HTTP boundary, including nested Prisma relations. */
export function sanitizeResponse(value: any): any {
  if (Array.isArray(value)) return value.map(sanitizeResponse);
  if (!value || typeof value !== 'object' || value instanceof Date || Buffer.isBuffer(value)) return value;
  // Prisma Decimal and other JSON values must retain their public representation.
  if (typeof value.toJSON === 'function') {
    const serialized = value.toJSON();
    if (serialized !== value) return sanitizeResponse(serialized);
  }
  const socialAccount = 'platform' in value && 'platformUserId' in value;
  return Object.fromEntries(Object.entries(value)
    .filter(([key]) => key !== 'password' && key !== 'refreshToken' && !(socialAccount && key === 'accessToken'))
    .map(([key, child]) => [key, sanitizeResponse(child)]));
}

@Injectable()
export class SensitiveFieldsInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(map(sanitizeResponse));
  }
}
