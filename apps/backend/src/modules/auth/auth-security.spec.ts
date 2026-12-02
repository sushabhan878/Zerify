import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { OAuth2Client } from 'google-auth-library';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { AuthService } from './auth.service';
import { GoogleAuthDto } from './dto/google-auth.dto';
import { LoginDto } from './dto/login.dto';
import { JwtStrategy } from './strategies/jwt.strategy';
import { jwtOptions } from './jwt.config';

describe('authentication security', () => {
  const secret = 'configured-test-secret-that-is-not-a-fallback';
  const config = (values: Record<string, string>) => ({ get: (key: string) => values[key] }) as ConfigService;
  let repository: any, service: AuthService;
  beforeEach(() => {
    repository = { findByEmail: jest.fn(), findById: jest.fn().mockResolvedValue({ id: 'user', role: 'BRAND' }),
      findEmailVerification: jest.fn(), createGoogleUser: jest.fn() };
    service = new AuthService(repository, new JwtService({ secret }), {} as any,
      config({ GOOGLE_CLIENT_ID: 'our-client', GOOGLE_CLIENT_SECRET: 'client-secret' }));
  });
  afterEach(() => jest.restoreAllMocks());

  it('rejects email-only impersonation before looking up a user', async () => {
    await expect(service.googleAuth({ email: 'victim@example.com' })).rejects.toThrow('verified Google identity');
    expect(repository.findByEmail).not.toHaveBeenCalled();
  });
  it('does not fall back to request identity when ID token verification fails', async () => {
    jest.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockRejectedValue(new Error('invalid signature') as never);
    await expect(service.googleAuth({ credential: 'forged', email: 'victim@example.com' })).rejects.toThrow('Google authentication failed');
    expect(repository.findByEmail).not.toHaveBeenCalled();
  });
  it('requires verified email and a subject even for an accepted Google response', async () => {
    jest.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValue({ getPayload: () => ({ email: 'victim@example.com', sub: 'google-user', email_verified: false }) } as never);
    await expect(service.googleAuth({ credential: 'id-token' })).rejects.toThrow('verified Google identity');
  });
  it('verifies the ID token against our client and uses only the verified identity', async () => {
    const verify = jest.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValue({ getPayload: () => ({ email: 'Creator@Example.com', sub: 'google-user', email_verified: true }) } as never);
    repository.findByEmail.mockResolvedValue({ id: 'creator', email: 'creator@example.com', role: 'INFLUENCER', password: 'private' });
    const result = await service.googleAuth({ credential: 'id-token', email: 'attacker@example.com' });
    expect(verify).toHaveBeenCalledWith({ idToken: 'id-token', audience: 'our-client' });
    expect(repository.findByEmail).toHaveBeenCalledWith('creator@example.com');
    expect(result.user.password).toBeUndefined();
    expect(result.accessToken).toBeTruthy();
  });
  it.each([{ aud: 'other-client', expiry_date: Date.now() + 60000 }, { aud: 'our-client', expiry_date: 1 }])('rejects a wrong-audience or expired access token', async info => {
    jest.spyOn(OAuth2Client.prototype, 'getTokenInfo').mockResolvedValue(info as any);
    await expect(service.googleAuth({ accessToken: 'token' })).rejects.toThrow('Google authentication failed');
    expect(repository.findByEmail).not.toHaveBeenCalled();
  });
  it('supports a verified popup access-token login', async () => {
    jest.spyOn(OAuth2Client.prototype, 'getTokenInfo').mockResolvedValue({ aud: 'our-client', expiry_date: Date.now() + 60000 } as any);
    jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true, json: async () => ({ email: 'creator@example.com', sub: 'google-user', email_verified: true }) } as Response);
    repository.findByEmail.mockResolvedValue({ id: 'creator', role: 'INFLUENCER' });
    expect((await service.googleAuth({ accessToken: 'popup-token' })).accessToken).toBeTruthy();
    expect(repository.findByEmail).toHaveBeenCalledWith('creator@example.com');
  });
  it('exchanges an authorization code and verifies the resulting ID token', async () => {
    const exchange = jest.spyOn(OAuth2Client.prototype, 'getToken').mockResolvedValue({ tokens: { id_token: 'exchanged-id-token' } } as never);
    const verify = jest.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValue({ getPayload: () => ({ email: 'creator@example.com', sub: 'google-user', email_verified: true }) } as never);
    repository.findByEmail.mockResolvedValue({ id: 'creator', role: 'INFLUENCER' });
    expect((await service.googleAuth({ code: 'authorization-code', redirectUri: 'https://app.example.com/callback' })).accessToken).toBeTruthy();
    expect(exchange).toHaveBeenCalledWith({ code: 'authorization-code', redirect_uri: 'https://app.example.com/callback' });
    expect(verify).toHaveBeenCalledWith({ idToken: 'exchanged-id-token', audience: 'our-client' });
  });
  it('forbids ADMIN through validation and service checks', async () => {
    expect(await validate(plainToInstance(GoogleAuthDto, { role: 'ADMIN' }))).toHaveLength(1);
    await expect(service.googleAuth({ role: 'ADMIN' } as any)).rejects.toThrow('Choose Brand or Influencer');
    expect(repository.createGoogleUser).not.toHaveBeenCalled();
  });
  it('normalizes login email in both validation and repository lookup', async () => {
    const dto = plainToInstance(LoginDto, { email: '  OWNER@Example.com  ', password: 'password123' });
    expect(await validate(dto)).toHaveLength(0);
    repository.findByEmail.mockResolvedValue({ id: 'owner', role: 'BRAND', password: await bcrypt.hash('password123', 4) });
    await service.loginBrand(dto);
    expect(repository.findByEmail).toHaveBeenCalledWith('owner@example.com');
  });
  it.each(['registerBrand', 'registerInfluencer'])('rejects expired verification in %s', async method => {
    repository.findEmailVerification.mockResolvedValue({ isVerified: true, expiresAt: new Date(0) });
    await expect(service[method]({ email: 'owner@example.com', password: 'password123', name: 'Owner' })).rejects.toThrow('verify your email');
  });
  it('fails closed if JWT_SECRET is missing', () => {
    expect(() => jwtOptions(config({ JWT_SECRET: '' }))).toThrow('JWT_SECRET');
  });
  const authenticate = (strategy: JwtStrategy, token: string) => new Promise<boolean>(resolve => {
    (strategy as any).success = () => resolve(true);
    (strategy as any).fail = () => resolve(false);
    (strategy as any).error = () => resolve(false);
    strategy.authenticate({ headers: { authorization: `Bearer ${token}` } } as any);
  });
  it.each(['zerify-dev-secret-key-super-secure', 'zerify-secret-key-super-secure-jwt'])('rejects the legacy signing secret %s', async legacy => {
    const strategy = new JwtStrategy(repository, config({ JWT_SECRET: secret }));
    expect(await authenticate(strategy, jwt.sign({ sub: 'user' }, legacy))).toBe(false);
    expect(repository.findById).not.toHaveBeenCalled();
  });
  it('enforces JWT expiry and disallows verification-only tokens', async () => {
    const strategy = new JwtStrategy(repository, config({ JWT_SECRET: secret }));
    expect(await authenticate(strategy, jwt.sign({ sub: 'user' }, secret, { expiresIn: -1 }))).toBe(false);
    expect(await authenticate(strategy, jwt.sign({ email: 'owner@example.com', isEmailVerified: true }, secret))).toBe(false);
    expect(await authenticate(strategy, jwt.sign({ sub: 'user' }, secret, { expiresIn: '1h' }))).toBe(true);
  });
});
