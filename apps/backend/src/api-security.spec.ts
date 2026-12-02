import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { AppModule } from './app.module';
import { PrismaService } from './database/prisma.service';
import { CurrencyService } from './modules/currency/currency.service';
import { OutboxService } from './modules/messaging/outbox.service';
import { SocialService } from './modules/social/social.service';
import { MailService } from './modules/mail/mail.service';
import { BrandService } from './modules/brand/brand.service';
import { InfluencerService } from './modules/influencer/influencer.service';

describe('HTTP security smoke checks with isolated data', () => {
  let app: INestApplication, base: string;
  const users = { brand: { id: 'brand', role: 'BRAND' }, creator: { id: 'creator', role: 'INFLUENCER' }, stranger: { id: 'stranger', role: 'INFLUENCER' } };
  const profile = jest.fn().mockResolvedValue({ companyName: 'Test Brand' });
  const token = (sub: string, secret = process.env.JWT_SECRET) => jwt.sign({ sub }, secret, { expiresIn: '5m' });
  const request = (path: string, sub?: string, method = 'GET') => fetch(`${base}${path}`, {
    method, headers: sub ? { Authorization: `Bearer ${token(sub)}` } : {},
  });
  beforeAll(async () => {
    const prisma = {
      user: { findUnique: jest.fn(async ({ where }) => users[where.id] || null) },
      campaignOffer: { findUnique: jest.fn().mockResolvedValue({ id: 'offer', application: {
        campaign: { brandProfile: { userId: 'brand' } }, influencerProfile: { userId: 'creator', user: { password: 'private-hash' } },
        socialAccount: { platform: 'INSTAGRAM', platformUserId: 'social', accessToken: 'private-token' },
      } }) },
    };
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService).useValue(prisma)
      .overrideProvider(CurrencyService).useValue({})
      .overrideProvider(OutboxService).useValue({})
      .overrideProvider(SocialService).useValue({})
      .overrideProvider(MailService).useValue({})
      .overrideProvider(BrandService).useValue({
        getProfile: profile,
        updateCompanyInfo: jest.fn(async (userId, data) => {
          const updated = { id: 'test-brand', userId, ...data };
          profile.mockResolvedValue(updated);
          return updated;
        }),
      })
      .overrideProvider(InfluencerService).useValue({ getProfile: jest.fn() })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.listen(0, '127.0.0.1');
    base = `${await app.getUrl()}/api/v1`;
  });
  afterAll(async () => { await app?.close(); });

  it.each(['/brand/profile', '/influencer/profile', '/me/preferences/currency'])('requires a valid session for %s', async path => {
    const response = await request(path);
    expect(response.status).toBe(401);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('vary')).toContain('Authorization');
  });
  it('rejects unauthenticated upload signatures and cross-role profile access', async () => {
    expect((await request('/file-upload/signature', undefined, 'POST')).status).toBe(401);
    expect((await request('/brand/profile', 'creator')).status).toBe(403);
    expect((await request('/influencer/profile', 'brand')).status).toBe(403);
    expect(profile).not.toHaveBeenCalled();
  });
  it('accepts only our configured signing key and passes the verified user ID', async () => {
    const forged = await fetch(`${base}/brand/profile`, { headers: { Authorization: `Bearer ${token('brand', 'zerify-dev-secret-key-super-secure')}` } });
    expect(forged.status).toBe(401);
    expect((await request('/brand/profile', 'brand')).status).toBe(200);
    expect(profile).toHaveBeenCalledWith('brand');
  });
  it('guards offer ownership and removes nested credentials from allowed responses', async () => {
    expect((await request('/offers/offer', 'stranger')).status).toBe(403);
    const response = await request('/offers/offer', 'creator');
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.application.influencerProfile.user).not.toHaveProperty('password');
    expect(body.application.socialAccount).not.toHaveProperty('accessToken');
  });
  it('does not authenticate Google email-only identity or public ADMIN registration', async () => {
    for (const body of [{ email: 'victim@example.com' }, { email: 'victim@example.com', role: 'ADMIN' }]) {
      const response = await fetch(`${base}/auth/google`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      expect([400, 401]).toContain(response.status);
      expect(await response.json()).not.toHaveProperty('accessToken');
    }
  });

  it('serves warm summaries, checks authorization on every hit and refreshes after a successful HTTP mutation', async () => {
    profile.mockClear();
    profile.mockResolvedValue({ id: 'test-brand', userId: 'brand', companyName: 'Before' });
    expect((await (await request('/brand/profile/summary', 'brand')).json()).companyName).toBe('Before');
    expect((await (await request('/brand/profile/summary', 'brand')).json()).companyName).toBe('Before');
    expect(profile).toHaveBeenCalledTimes(1);
    expect((await request('/brand/profile/summary')).status).toBe(401);
    expect((await request('/brand/profile/summary', 'creator')).status).toBe(403);
    const updated = await fetch(`${base}/brand/company-info`, {
      method: 'PUT', headers: { Authorization: `Bearer ${token('brand')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyName: 'After' }),
    });
    expect(updated.status).toBe(200);
    expect((await (await request('/brand/profile/summary', 'brand')).json()).companyName).toBe('After');
    expect(profile).toHaveBeenCalledTimes(2);
  });
});
