import { createHmac } from 'node:crypto';
import { authRateLimitKey } from '../src/modules/auth/auth-rate-limits';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { JwtStrategy } from '../src/modules/auth/strategies/jwt.strategy';
import { verifyRealtimeTicket } from '../src/modules/auth/realtime-ticket';

describe('browser session revocation and realtime scope', () => {
  const secret = 'browser-session-test-signing-key';
  const jwt = new JwtService({ secret });
  const config = new ConfigService({ JWT_SECRET: secret });

  it('rejects revoked browser credentials and realtime tickets on the HTTP strategy', async () => {
    const repository = { isSessionRevoked: jest.fn().mockResolvedValue(true), findById: jest.fn() };
    const strategy = new JwtStrategy(repository as never, config);
    const accessClaims = { sub: 'user', email: 'user@example.test', role: 'BRAND', jti: 'revoked' };
    await expect(strategy.validate({} as never, accessClaims)).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(strategy.validate({} as never, { ...accessClaims, aud: 'zerify-realtime' })).rejects
      .toBeInstanceOf(UnauthorizedException);
    expect(repository.findById).not.toHaveBeenCalled();
  });

  it('accepts a scoped realtime ticket only while its session remains active', async () => {
    const table = { findUnique: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'browser' }) };
    const prisma = { revokedSession: table };
    const accessToken = jwt.sign({ sub: 'user' }, { jwtid: 'browser', expiresIn: '1h' });
    const ticket = jwt.sign({ sub: 'user', sessionId: 'browser' }, {
      audience: 'zerify-realtime', expiresIn: '1m',
    });
    await expect(verifyRealtimeTicket(jwt, accessToken, prisma as never)).rejects.toThrow('Invalid realtime');
    await expect(verifyRealtimeTicket(jwt, ticket, prisma as never)).resolves.toMatchObject({ sub: 'user' });
    await expect(verifyRealtimeTicket(jwt, ticket, prisma as never)).rejects.toThrow('expired');
  });
});

describe('browser proxy rate limits', () => {
  it('uses only signed, fresh and route-bound client IPs', () => {
    const existing = process.env.BROWSER_PROXY_RATE_LIMIT_SECRET;
    const secret = 'test-proxy-secret';
    process.env.BROWSER_PROXY_RATE_LIMIT_SECRET = secret;
    try {
      const timestamp = Date.now().toString();
      const ip = '203.0.113.10';
      const path = '/api/v1/auth/login';
      const signature = createHmac('sha256', secret).update([timestamp, ip, 'POST', path].join('|')).digest('hex');
      const key = (header: string, originalUrl = path) => authRateLimitKey({
        ip: '192.0.2.10', method: 'POST', originalUrl, get: () => header,
      } as never);

      expect(key([timestamp, ip, signature].join('|'))).toBe(ip);
      expect(key([timestamp, '203.0.113.11', signature].join('|'))).toBe('192.0.2.10');
      expect(key([timestamp, ip, signature].join('|'), '/api/v1/auth/google')).toBe('192.0.2.10');
    } finally {
      if (existing === undefined) delete process.env.BROWSER_PROXY_RATE_LIMIT_SECRET;
      else process.env.BROWSER_PROXY_RATE_LIMIT_SECRET = existing;
    }
  });
});
