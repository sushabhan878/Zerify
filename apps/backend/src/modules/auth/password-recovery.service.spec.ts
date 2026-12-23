import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PasswordRecoveryService } from './password-recovery.service';

describe('password recovery', () => {
  const config = new ConfigService({ JWT_SECRET: 'test-secret', FRONTEND_URL: 'https://app.example.test' });
  const jwt = new JwtService({ secret: 'test-secret' });
  let current: { id: string; email: string; password: string };
  let accounts: any;
  let mail: any;
  let recovery: PasswordRecoveryService;

  beforeEach(() => {
    current = { id: 'user-id', email: 'user@example.test', password: 'existing-hash' };
    accounts = {
      findPasswordAccount: jest.fn(async ({ email, id }) => email === current.email || id === current.id ? { ...current } : null),
      replacePassword: jest.fn(async (_id, previous, next) => {
        if (previous !== current.password) return false;
        current.password = next;
        return true;
      }),
    };
    mail = { sendPasswordResetLink: jest.fn().mockResolvedValue({ success: true }) };
    recovery = new PasswordRecoveryService(accounts, mail, jwt, config);
  });

  async function requestToken() {
    await recovery.request(current.email);
    await new Promise<void>((resolve) => setImmediate(resolve));
    const link = new URL(mail.sendPasswordResetLink.mock.calls[0][1]);
    expect(link.origin).toBe('https://app.example.test');
    expect(link.pathname).toBe('/reset-password');
    expect(link.search).toBe('');
    return new URLSearchParams(link.hash.slice(1)).get('token');
  }

  it('gives unknown addresses the same response as known addresses', async () => {
    expect(await recovery.request('unknown@example.test')).toEqual({ accepted: true });
    expect(mail.sendPasswordResetLink).not.toHaveBeenCalled();
    expect(await recovery.request(current.email)).toEqual({ accepted: true });
  });

  it('uses a separate token key and allows only one concurrent password change', async () => {
    const resetToken = await requestToken();
    expect(() => jwt.verify(resetToken)).toThrow();
    const results = await Promise.allSettled([
      recovery.complete(resetToken, 'new-password-one'),
      recovery.complete(resetToken, 'new-password-two'),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(await bcrypt.compare('new-password-one', current.password) || await bcrypt.compare('new-password-two', current.password)).toBe(true);
    await expect(recovery.complete(resetToken, 'new-password-three')).rejects.toThrow('invalid or expired');
  });

  it('rejects recovery tokens after twenty minutes', async () => {
    const resetToken = await requestToken();
    const now = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 21 * 60 * 1000);
    try {
      await expect(recovery.complete(resetToken, 'new-password-one')).rejects.toThrow('invalid or expired');
      expect(accounts.replacePassword).not.toHaveBeenCalled();
    } finally {
      now.mockRestore();
    }
  });
});
