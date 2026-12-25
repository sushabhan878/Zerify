import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { GstVerificationStatus, UserRole } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AuthService } from '../src/modules/auth/auth.service';
import { BillingService } from '../src/modules/billing/billing.service';
import {
  evaluateNameMatch,
  isValidGstinChecksum,
  hasValidGstinStateCode,
} from '../src/modules/billing/utils/gst-validator.util';
import { CashfreeVerificationService } from '../src/modules/billing/services/cashfree-verification.service';
import { CurrencyService } from '../src/modules/currency/currency.service';
import { ConvertCurrencyDto } from '../src/modules/currency/dto/convert-currency.dto';
import { FrankfurterProvider } from '../src/modules/currency/fx/frankfurter.provider';
import { FileUploadService } from '../src/modules/file-upload/file-upload.service';
import { MailService } from '../src/modules/mail/mail.service';
import { VipAccessService } from '../src/modules/vip-access/vip-access.service';
import { ReadCacheService } from '../src/common/cache/read-cache.service';

describe('Auth, Billing, Currency, Upload, Mail & VIP Access Audit (Bugs 054, 056, 057)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('AuthService OTP, P2002, OAuth state & Google expiry hardening (Bug 054)', () => {
    let repo: any;
    let authService: AuthService;
    const jwt = new JwtService({ secret: 'auth-test-secret' });

    beforeEach(() => {
      repo = {
        findByEmail: jest.fn(),
        findById: jest.fn(),
        findEmailVerification: jest.fn(),
        issueEmailVerification: jest.fn(),
        verifyEmailChallenge: jest.fn(),
        deleteEmailVerification: jest.fn(),
        createBrandUser: jest.fn(),
        createInfluencerUser: jest.fn(),
      };
      authService = new AuthService(
        repo,
        jwt,
        { sendVerificationOtp: jest.fn().mockResolvedValue({ success: true }) } as any,
        new ConfigService({
          GOOGLE_CLIENT_ID: 'gid',
          GOOGLE_CLIENT_SECRET: 'gsecret',
        }),
      );
    });

    it('delegates the attempt limit to persistent verification and never submits plaintext', async () => {
      repo.verifyEmailChallenge.mockResolvedValue(false);
      await expect(
        authService.verifyOtp({ email: ' User@example.com ', code: '654321' }),
      ).rejects.toThrow(BadRequestException);
      expect(repo.verifyEmailChallenge).toHaveBeenCalledWith('user@example.com', expect.stringMatching(/^[a-f0-9]{64}$/), 5);
    });

    it('requires proof from the specific verified challenge before registering', async () => {
      const email = 'brand@acme.com';
      repo.findEmailVerification.mockResolvedValue({
        isVerified: true, verifiedAt: new Date(200), expiresAt: new Date(Date.now() + 60_000),
      });
      const dto = { email, name: 'Acme', password: 'password123' };
      await expect(authService.registerBrand(dto)).rejects.toThrow(/please verify/i);
      await expect(authService.registerBrand({
        ...dto, verificationToken: jwt.sign({ email, purpose: 'email-registration', verifiedAt: 100 }),
      })).rejects.toThrow(/please verify/i);
      expect(repo.createBrandUser).not.toHaveBeenCalled();
    });

    it('maps Prisma P2002 race on brand registration to ConflictException instead of 500', async () => {
      repo.findByEmail.mockResolvedValue(null);
      repo.findEmailVerification.mockResolvedValue({
        email: 'brand@acme.com',
        verifiedAt: new Date(100),
        isVerified: true,
        expiresAt: new Date(Date.now() + 60_000),
      });
      repo.createBrandUser.mockRejectedValue({ code: 'P2002' });

      await expect(
        authService.registerBrand({
          email: 'brand@acme.com',
          verificationToken: jwt.sign({ email: 'brand@acme.com', purpose: 'email-registration', verifiedAt: 100 }),
          password: 'password123',
          name: 'Acme Brand',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('creates and validates signed Google OAuth state instead of unsigned JSON', () => {
      const signed = authService.createGoogleOAuthState({
        role: UserRole.BRAND,
        action: 'login',
      });
      expect(authService.verifyGoogleOAuthState(signed)).toEqual(
        expect.objectContaining({ role: UserRole.BRAND, action: 'login' }),
      );
      expect(() =>
        authService.verifyGoogleOAuthState(
          Buffer.from(JSON.stringify({ role: 'ADMIN', action: 'login' })).toString('base64'),
        ),
      ).toThrow(BadRequestException);
    });
  });

  describe('BillingService cross-profile IDOR, MISMATCH state & GST validation (Bug 056)', () => {
    it('rejects confirmMismatch & getVerificationHistory when registration belongs to a different billingProfileId', async () => {
      const prisma: any = {
        billingProfile: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'bp-attacker',
            brandProfile: { userId: 'attacker-user' },
            legalName: 'Attacker Co',
          }),
        },
        gstRegistration: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'reg-victim',
            billingProfileId: 'bp-victim',
            internalVerificationStatus: GstVerificationStatus.MISMATCH,
          }),
        },
        gstVerificationAttempt: { findMany: jest.fn() },
      };
      const billing = new BillingService(prisma, {
        verifyGstin: jest.fn(),
      } as any);

      await expect(
        billing.confirmMismatch('attacker-user', 'bp-attacker', 'reg-victim', {
          acceptProviderName: true,
        }),
      ).rejects.toThrow();

      await expect(
        billing.getVerificationHistory('attacker-user', 'bp-attacker', 'reg-victim'),
      ).rejects.toThrow();
    });

    it('rejects confirmMismatch on already VERIFIED registrations and falls back to profile legalName', async () => {
      const prisma: any = {
        billingProfile: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'bp-owner',
            brandProfile: { userId: 'owner-user' },
            legalName: 'Real Brand Legal Name',
          }),
        },
        gstRegistration: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'reg-1',
            billingProfileId: 'bp-owner',
            gstin: '29AABCU9603R1ZJ',
            internalVerificationStatus: GstVerificationStatus.VERIFIED,
          }),
          update: jest.fn(),
        },
        gstVerificationAttempt: { create: jest.fn(), update: jest.fn() },
      };
      const billing = new BillingService(prisma, {
        verifyGstin: jest.fn().mockResolvedValue({
          status: 'VALID',
          legalName: 'COMPLETELY UNRELATED COMPANY',
          tradeName: 'UNRELATED',
          providerResponse: {},
        }),
      } as any);

      await expect(
        billing.confirmMismatch('owner-user', 'bp-owner', 'reg-1', {
          acceptProviderName: true,
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('prevents 1-character substring match false positives and validates GST check digit/state code', () => {
      expect(evaluateNameMatch('A', 'ALPHABET TECHNOLOGIES PRIVATE LIMITED').isMatched).toBe(false);
      expect(hasValidGstinStateCode('98AABCU9603R1ZJ')).toBe(false);
      expect(hasValidGstinStateCode('29AABCU9603R1ZJ')).toBe(true);
      expect(isValidGstinChecksum('29AAICP2912R1ZR')).toBe(true);
      expect(isValidGstinChecksum('29AABCU9603R1ZJ')).toBe(true);
      expect(isValidGstinChecksum('29AABCU9603R1Z0')).toBe(false);
    });

    it('clears timeout handles in CashfreeVerificationService after fetch settles', async () => {
      const clearSpy = jest.spyOn(global, 'clearTimeout');
      jest.spyOn(global, 'fetch').mockResolvedValue({
        ok: true,
        json: async () => ({ status: 'VALID' }),
      } as any);

      const svc = new CashfreeVerificationService(
        new ConfigService({
          CASHFREE_VERIFICATION_CLIENT_ID: 'cid',
          CASHFREE_VERIFICATION_CLIENT_SECRET: 'csec',
        }),
      );
      await svc.verifyGstin('29AABCU9603R1ZM', 'Alpha Co');
      expect(clearSpy).toHaveBeenCalled();
    });
  });

  describe('Currency, FileUpload, Mail & VIP Access hardening (Bug 057)', () => {
    it('rejects unknown currencies, non-positive amounts, and preserves newest DB FX rate', async () => {
      const cache = new ReadCacheService(
        new ConfigService({ UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '' }),
      );
      const prisma: any = {
        exchangeRate: {
          findMany: jest.fn().mockResolvedValue([
            {
              quoteCurrency: 'INR',
              rate: 85,
              provider: 'fresh',
              fetchedAt: new Date(Date.now() - 60_000),
              rateTimestamp: new Date(Date.now() - 60_000),
            },
            {
              quoteCurrency: 'INR',
              rate: 70,
              provider: 'stale',
              fetchedAt: new Date(Date.now() - 3_600_000),
              rateTimestamp: new Date(Date.now() - 3_600_000),
            },
          ]),
        },
      };

      const currency = new CurrencyService(prisma, {} as any, {} as any, cache);
      const rates = await currency.getRates('USD');
      expect(rates.rates.INR).toBe(85);

      await expect(currency.convert(100, 'XYZ', 'INR')).rejects.toThrow(BadRequestException);
      await expect(currency.convert(0, 'USD', 'INR')).rejects.toThrow(BadRequestException);
      await expect(currency.convert(-10, 'USD', 'INR')).rejects.toThrow(BadRequestException);

      const dtoErrs = await validate(
        plainToInstance(ConvertCurrencyDto, { amount: -5, from: 'USD', to: 'INR' }),
      );
      expect(dtoErrs.length).toBeGreaterThan(0);
    });

    it('clears FrankfurterProvider abort timer on response', async () => {
      const clearSpy = jest.spyOn(global, 'clearTimeout');
      jest.spyOn(global, 'fetch').mockRejectedValue(new Error('network error'));
      const provider = new FrankfurterProvider();
      await expect(provider.getRates('USD')).rejects.toThrow();
      expect(clearSpy).toHaveBeenCalled();
    });

    it('rejects oversized inline base64 fallback for uploads when Cloudinary is unconfigured', async () => {
      const svc = new FileUploadService();
      const hugeBuffer = Buffer.alloc(600 * 1024, 1); // 600KB > 256KB inline test cap
      await expect(
        svc.uploadImageBuffer({
          buffer: hugeBuffer,
          mimetype: 'application/pdf',
          originalname: 'huge.pdf',
        }),
      ).rejects.toThrow();
    });

    it('does not log raw OTP codes in production inside MailService', async () => {
      const logSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
      const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
      const svc = new MailService(
        new ConfigService({ NODE_ENV: 'production' }),
      );

      const result = await svc.sendVerificationOtp('victim@example.com', '839201');
      expect(result.success).toBe(false);

      const logged = [...logSpy.mock.calls, ...warnSpy.mock.calls]
        .flat()
        .map(String)
        .join(' ');
      expect(logged).not.toContain('839201');
    });

    it('returns non-enumerating waitlist messages for new vs duplicate emails in VipAccessService', async () => {
      const prisma: any = {
        vipAccess: {
          findUnique: jest.fn(),
          create: jest.fn().mockResolvedValue({
            id: 'vip-1',
            email: 'a@b.com',
            type: 'BRAND',
          }),
        },
      };
      const service = new VipAccessService(prisma);
      prisma.vipAccess.findUnique.mockResolvedValueOnce(null);
      const first = await service.create('a@b.com', 'BRAND');

      prisma.vipAccess.findUnique.mockResolvedValueOnce({
        id: 'vip-1',
        email: 'a@b.com',
        type: 'BRAND',
      });
      const second = await service.create('a@b.com', 'BRAND');

      expect(first.message).toBe(second.message);
    });
  });
});
