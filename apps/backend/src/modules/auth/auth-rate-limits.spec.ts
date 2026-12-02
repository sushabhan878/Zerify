import * as express from 'express';
import { Server } from 'http';
import { authRateLimits } from './auth-rate-limits';

describe('authentication attempt throttling', () => {
  let server: Server, base: string;
  beforeAll(async () => {
    const app = express();
    const limits = authRateLimits();
    app.post('/verify', limits.verifyOtp, (_req, res) => res.json({ success: true }));
    server = await new Promise<Server>(resolve => {
      const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
    });
    base = `http://127.0.0.1:${(server.address() as any).port}`;
  });
  afterAll(async () => { await new Promise<void>(resolve => server.close(() => resolve())); });
  it('limits repeated OTP guesses and sends a retry header', async () => {
    for (let attempt = 0; attempt < 10; attempt++) {
      expect((await fetch(`${base}/verify`, { method: 'POST' })).status).toBe(200);
    }
    const denied = await fetch(`${base}/verify`, { method: 'POST' });
    expect(denied.status).toBe(429);
    expect(Number(denied.headers.get('retry-after'))).toBeGreaterThan(0);
  });
});
