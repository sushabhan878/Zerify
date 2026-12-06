import { decryptToken, encryptToken, generateOAuthState, verifyOAuthState } from '../src/modules/social/utils/crypto.util';

describe('social credential encryption', () => {
  const original = { ...process.env };
  afterEach(() => { process.env = { ...original }; });

  it('requires a separate key even when a JWT signing secret is configured', () => {
    delete process.env.SOCIAL_ENCRYPTION_SECRET;
    expect(() => encryptToken('provider-token')).toThrow('SOCIAL_ENCRYPTION_SECRET');
    process.env.SOCIAL_ENCRYPTION_SECRET = process.env.JWT_SECRET;
    expect(() => encryptToken('provider-token')).toThrow('must differ');
  });

  it('reads the previous key during rotation and writes with the active key', () => {
    const old = process.env.SOCIAL_ENCRYPTION_SECRET;
    const existing = encryptToken('provider-token');
    process.env.SOCIAL_ENCRYPTION_SECRET = 'new-dedicated-social-secret';
    process.env.SOCIAL_PREVIOUS_ENCRYPTION_SECRET = old;
    const rewritten = encryptToken(decryptToken(existing));
    delete process.env.SOCIAL_PREVIOUS_ENCRYPTION_SECRET;
    expect(decryptToken(rewritten)).toBe('provider-token');
    expect(() => decryptToken(existing)).toThrow('authenticate');
  });

  it('separates OAuth state from stored provider credentials', () => {
    const state = generateOAuthState('subject');
    expect(verifyOAuthState(state).isValid).toBe(true);
    expect(() => decryptToken(state)).toThrow('authenticate');
    expect(verifyOAuthState(encryptToken(JSON.stringify({ userId: 'subject', ts: Date.now() }))).isValid).toBe(false);
  });
});
