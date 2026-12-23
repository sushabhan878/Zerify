import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Prisma, UserRole, SocialPlatform, SocialAccountStatus } from '@prisma/client';
import { RegisterBrandDto } from './dto/register-brand.dto';
import { RegisterInfluencerDto } from './dto/register-influencer.dto';

@Injectable()
export class AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      include: {
        brandProfile: true,
        influencer: true,
      },
    });
  }

  async findById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      include: {
        brandProfile: true,
        influencer: true,
      },
    });
  }

  findPasswordAccount(where: Prisma.UserWhereUniqueInput) {
    return this.prisma.user.findUnique({ where, select: { id: true, email: true, password: true } });
  }

  async replacePassword(id: string, currentPasswordHash: string, newPasswordHash: string) {
    const result = await this.prisma.user.updateMany({
      where: { id, password: currentPasswordHash },
      data: { password: newPasswordHash },
    });
    return result.count === 1;
  }

  async issueEmailVerification(email: string, code: string, expiresAt: Date, resendBefore: Date) {
    const data = { code, expiresAt, isVerified: false, verifiedAt: null, failedAttempts: 0 };
    const updated = await this.prisma.emailVerification.updateMany({
      where: {
        email,
        OR: [
          { isVerified: false, expiresAt: { lte: resendBefore } },
          { isVerified: true, expiresAt: { lte: new Date() } },
        ],
      },
      data,
    });
    if (updated.count === 1) return true;

    try {
      await this.prisma.emailVerification.create({ data: { email, ...data } });
      return true;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return false;
      throw error;
    }
  }

  async findEmailVerification(email: string) {
    return this.prisma.emailVerification.findUnique({ where: { email } });
  }

  async verifyEmailChallenge(email: string, code: string, maxAttempts: number) {
    const [result] = await this.prisma.$queryRaw<{ verifiedAt: Date | null }[]>`
      UPDATE "email_verifications"
      SET "isVerified" = ("code" = ${code}),
          "verifiedAt" = CASE WHEN "code" = ${code} THEN CURRENT_TIMESTAMP ELSE NULL END,
          "failedAttempts" = "failedAttempts" + CASE WHEN "code" = ${code} THEN 0 ELSE 1 END,
          "code" = CASE WHEN "code" = ${code} THEN '' ELSE "code" END,
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE "email" = ${email}
        AND NOT "isVerified"
        AND "expiresAt" > CURRENT_TIMESTAMP
        AND "failedAttempts" < ${maxAttempts}
      RETURNING "verifiedAt"
    `;
    return result?.verifiedAt ?? null;
  }

  async deleteEmailVerification(email: string) {
    const cleanEmail = email.trim().toLowerCase();
    try {
      return await (this.prisma as any).emailVerification.delete({
        where: { email: cleanEmail },
      });
    } catch {
      return null;
    }
  }

  /**
   * Atomically creates a User record with BRAND role and populates BrandProfile
   */
  async createBrandUser(dto: RegisterBrandDto, hashedPassword: string) {
    const { email, name, companyName, website, currency, budget } = dto;

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          name: name || email.split('@')[0],
          password: hashedPassword,
          role: UserRole.BRAND,
          isEmailVerified: true,
          emailVerifiedAt: new Date(),
        },
      });

      await tx.brandProfile.create({
        data: {
          userId: user.id,
          companyName: companyName || name || 'My Brand',
          website: website || null,
          currency: currency || 'INR',
          campaignBudget: budget !== undefined && budget !== null ? String(budget) : null,
        },
      });

      return tx.user.findUnique({
        where: { id: user.id },
        include: { brandProfile: true, influencer: true },
      });
    });
  }

  /**
   * Atomically creates a User record with INFLUENCER role and populates InfluencerProfile
   */
  async createInfluencerUser(dto: RegisterInfluencerDto, hashedPassword: string) {
    const {
      email,
      name,
      handle,
      platform,
      avatarUrl,
      bio,
      gender,
      category,
      pricingRange,
    } = dto;

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          name: name || email.split('@')[0],
          password: hashedPassword,
          role: UserRole.INFLUENCER,
          isEmailVerified: true,
          emailVerifiedAt: new Date(),
        },
      });

      const profile = await tx.influencerProfile.create({
        data: {
          userId: user.id,
          handle: handle || `@${(name || 'creator').toLowerCase().replace(/\s+/g, '')}`,
          avatarUrl: avatarUrl || null,
          bio: bio || null,
          gender: gender || null,
          niches: dto.niches || (category ? [category] : []),
          location: dto.location || null,
          phoneCode: dto.phoneCode || '+1',
          phoneNumber: dto.phoneNumber || null,
          dob: dto.dob ? new Date(dto.dob) : null,
          contentLanguages: dto.contentLanguages || [],
          availableForBarter: Boolean(dto.availableForBarter),
          availableForRelocation: Boolean(dto.availableForRelocation),
          collaborationTypes: dto.collaborationTypes || [],
          minPricePerReel: dto.minPricePerReel ? Number(dto.minPricePerReel) : null,
          currency: dto.currency || 'INR',
          responseTime: dto.responseTime || 'Within 24 hours',
          pricingRange: pricingRange || null,
        },
      });

      return tx.user.findUnique({
        where: { id: user.id },
        include: { brandProfile: true, influencer: true },
      });
    });
  }

  /**
   * Atomically creates a User record from Google OAuth and populates BrandProfile or InfluencerProfile
   */
  async createGoogleUser(params: {
    email: string;
    name?: string;
    avatarUrl?: string;
    googleId?: string;
    role: UserRole;
  }) {
    const { email, name, avatarUrl, googleId, role } = params;
    const cleanEmail = email.trim().toLowerCase();

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: cleanEmail,
          name: name || cleanEmail.split('@')[0],
          neonAuthId: googleId || null,
          role,
          isEmailVerified: true,
          emailVerifiedAt: new Date(),
        },
      });

      if (role === UserRole.BRAND) {
        await tx.brandProfile.create({
          data: {
            userId: user.id,
            companyName: name || 'My Brand',
            logoUrl: avatarUrl || null,
            currency: 'INR',
          },
        });
      } else {
        const handle = `@${(name || cleanEmail.split('@')[0]).toLowerCase().replace(/[^a-z0-9_]/g, '') || 'creator'}`;
        await tx.influencerProfile.create({
          data: {
            userId: user.id,
            handle,
            avatarUrl: avatarUrl || null,
            currency: 'INR',
          },
        });
      }

      return tx.user.findUnique({
        where: { id: user.id },
        include: { brandProfile: true, influencer: true },
      });
    });
  }

  async isSessionRevoked(id: string): Promise<boolean> {
    return Boolean(await this.prisma.revokedSession.findUnique({ where: { id } }));
  }

  async revokeSession(id: string, expiresAt: Date): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.revokedSession.deleteMany({ where: { expiresAt: { lte: new Date() } } }),
      this.prisma.revokedSession.upsert({ where: { id }, create: { id, expiresAt }, update: {} }),
    ]);
  }
}
