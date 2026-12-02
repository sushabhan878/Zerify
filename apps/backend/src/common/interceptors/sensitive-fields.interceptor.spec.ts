import { sanitizeResponse } from './sensitive-fields.interceptor';

describe('response credential boundary', () => {
  it('removes nested stored credentials while preserving issued login JWTs', () => {
    const response = { accessToken: 'issued-session-jwt', user: { password: 'bcrypt-hash', socialAccounts: [
      { id: 'social', platform: 'INSTAGRAM', platformUserId: 'provider-id', accessToken: 'encrypted-token', refreshToken: 'encrypted-refresh', followerCount: 1500 },
    ] } };
    const safe = sanitizeResponse(response);
    expect(safe).toEqual({ accessToken: 'issued-session-jwt', user: { socialAccounts: [
      { id: 'social', platform: 'INSTAGRAM', platformUserId: 'provider-id', followerCount: 1500 },
    ] } });
    expect(response.user.password).toBe('bcrypt-hash');
  });
  it('preserves values requiring normal JSON serialization', () => {
    const createdAt = new Date();
    const buffer = Buffer.from('file');
    const result = sanitizeResponse({ createdAt, amount: 100n, buffer, nullable: null });
    expect(result.createdAt).toBe(createdAt);
    expect(result.buffer).toBe(buffer);
    expect(result.amount).toBe(100n);
    expect(result.nullable).toBeNull();
  });
});
