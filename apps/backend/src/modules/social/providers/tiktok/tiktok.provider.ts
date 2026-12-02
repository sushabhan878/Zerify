import { Injectable, BadRequestException, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SocialPlatform } from '@prisma/client';
import { ISocialProvider } from '../social-provider.interface';
import { SocialAccountProfileDto } from '../../dto/social-account-profile.dto';

@Injectable()
export class TiktokProvider implements ISocialProvider {
  private readonly logger = new Logger(TiktokProvider.name);

  constructor(private readonly configService: ConfigService) {}

  getPlatform(): SocialPlatform {
    return SocialPlatform.TIKTOK;
  }

  private getClientKey(): string {
    return this.configService.get<string>('TIKTOK_CLIENT_KEY') || '';
  }

  getAuthUrl(redirectUri: string, state: string): string {
    const clientKey = this.getClientKey();
    if (!clientKey) {
      throw new BadRequestException('TikTok OAuth client key is not configured');
    }
    const scopes = encodeURIComponent('user.info.basic,video.list');

    return `https://www.tiktok.com/v2/auth/authorize/?client_key=${clientKey}&response_type=code&scope=${scopes}&redirect_uri=${encodeURIComponent(
      redirectUri,
    )}&state=${state}`;
  }

  async exchangeCodeAndGetAccounts(
    code: string,
    redirectUri: string,
  ): Promise<SocialAccountProfileDto[]> {
    const clientKey = this.getClientKey();
    const clientSecret = this.configService.get<string>('TIKTOK_CLIENT_SECRET') || '';
    if (!clientKey || !clientSecret) {
      throw new BadRequestException('TikTok OAuth credentials are not configured');
    }
    if (!code || code.startsWith('mock_')) {
      throw new BadRequestException('Invalid or simulated TikTok authorization code');
    }

    const tokenRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_key: clientKey,
        client_secret: clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      }),
      signal: AbortSignal.timeout(10000),
    });
    const tokenData: any = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData?.access_token) {
      throw new BadRequestException(tokenData?.error_description || 'Failed to exchange TikTok authorization code');
    }

    const userRes = await fetch(
      'https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,avatar_url,display_name,username,follower_count,is_verified',
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
        signal: AbortSignal.timeout(10000),
      },
    );
    const userJson: any = await userRes.json().catch(() => ({}));
    const user = userJson?.data?.user;
    if (!userRes.ok || !user?.open_id) {
      throw new BadRequestException('Failed to fetch authenticated TikTok user profile');
    }

    return [
      {
        platform: SocialPlatform.TIKTOK,
        platformUserId: user.open_id,
        username: user.username || user.display_name || user.open_id,
        displayName: user.display_name || user.username,
        avatar: user.avatar_url,
        followerCount: typeof user.follower_count === 'number' ? user.follower_count : 0,
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt: new Date(Date.now() + (Number(tokenData.expires_in) || 86400) * 1000),
      },
    ];
  }
}
