import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'crypto';
import { OAuth2Client, TokenPayload } from 'google-auth-library';
import { AuthRepository } from './auth.repository';
import { RegisterBrandDto } from './dto/register-brand.dto';
import { RegisterInfluencerDto } from './dto/register-influencer.dto';
import { LoginDto } from './dto/login.dto';
import { SendVerificationOtpDto } from './dto/send-verification-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { GoogleAuthDto } from './dto/google-auth.dto';
import { MailService } from '../mail/mail.service';
import { isProfessionalEmail } from '../../common/utils/email-domain.util';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly googleClient: OAuth2Client;
  private readonly otpAttempts = new Map<string, { count: number; lockedUntil: number }>();

  constructor(
    private readonly authRepository: AuthRepository,
    private readonly jwtService: JwtService,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
  ) {
    this.googleClient = new OAuth2Client(this.getGoogleClientId(), this.getGoogleClientSecret());
  }

  private getGoogleClientId(): string {
    return (
      this.configService.get<string>('GOOGLE_CLIENT_ID') ||
      this.configService.get<string>('YOUTUBE_CLIENT_ID') ||
      ''
    );
  }

  private getGoogleClientSecret(): string {
    return (
      this.configService.get<string>('GOOGLE_CLIENT_SECRET') ||
      this.configService.get<string>('YOUTUBE_CLIENT_SECRET') ||
      ''
    );
  }

  /**
   * Sends 6-digit verification OTP to the user's email address via Nodemailer
   */
  async sendVerificationOtp(dto: SendVerificationOtpDto) {
    const cleanEmail = dto.email.trim().toLowerCase();

    // Check if role is BRAND and email is a public domain
    if (dto.role === 'BRAND' && !isProfessionalEmail(cleanEmail)) {
      throw new BadRequestException(
        'Brands must use an official business email address (e.g. name@company.com). Public mail domains such as @gmail.com or @yahoo.com are not permitted.',
      );
    }

    // Check if account already exists
    const existing = await this.authRepository.findByEmail(cleanEmail);
    if (existing) {
      throw new ConflictException('An account with this email address already exists. Please login instead.');
    }

    // Generate 6-digit OTP code
    const code = randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Save or update verification record in database
    await this.authRepository.upsertEmailVerification(cleanEmail, code, expiresAt);

    // Send email via Nodemailer / Resend
    const mailResult = await this.mailService.sendVerificationOtp(cleanEmail, code, dto.role);

    const isProduction = process.env.NODE_ENV === 'production';
    const exposeDevOtp = !isProduction && process.env.EXPOSE_DEV_OTP === 'true';

    this.otpAttempts.delete(cleanEmail);

    if (!mailResult.success) {
      this.logger.error(`Failed to deliver OTP to ${cleanEmail}: ${mailResult.error}`);

      if (isProduction) {
        if (mailResult.error?.includes('testing emails to your own email address')) {
          throw new BadRequestException(
            'Resend sandbox limitation: Can only send emails to the account owner (contact.zerify@gmail.com). To send to any email address, please configure SMTP credentials in Render or verify a custom domain in Resend.',
          );
        }
        throw new BadRequestException(
          `Unable to send verification email: ${mailResult.error || 'Email service error'}. Please try again later.`,
        );
      }
    }

    return {
      success: true,
      message: mailResult.success
        ? `A 6-digit verification code has been sent to ${cleanEmail}. Valid for 10 minutes.`
        : exposeDevOtp
          ? `[DEV MODE] Verification code: ${code} (Email delivery failed: ${mailResult.error})`
          : `Verification code generated for ${cleanEmail}. Configure email transport to deliver it.`,
      devCode: exposeDevOtp ? code : undefined,
    };
  }

  /**
   * Verifies 6-digit OTP code
   */
  async verifyOtp(dto: VerifyOtpDto) {
    const cleanEmail = dto.email.trim().toLowerCase();
    const cleanCode = dto.code.trim();

    const attemptState = this.otpAttempts.get(cleanEmail);
    if (attemptState && attemptState.lockedUntil > Date.now()) {
      throw new BadRequestException('Too many failed verification attempts. Please request a new code.');
    }

    const record = await this.authRepository.findEmailVerification(cleanEmail);
    if (!record) {
      throw new BadRequestException('No verification request found for this email. Please request a new code.');
    }

    if (new Date() > new Date(record.expiresAt)) {
      this.otpAttempts.delete(cleanEmail);
      throw new BadRequestException('The verification code has expired. Please request a new code.');
    }

    const expectedBuf = Buffer.from(String(record.code || ''), 'utf8');
    const actualBuf = Buffer.from(cleanCode, 'utf8');
    const matches =
      expectedBuf.length === actualBuf.length && timingSafeEqual(expectedBuf, actualBuf);

    if (!matches) {
      if (this.otpAttempts.size > 5000) {
        this.otpAttempts.clear();
      }
      const nextCount = (attemptState?.count ?? 0) + 1;
      if (nextCount >= 5) {
        this.otpAttempts.set(cleanEmail, {
          count: nextCount,
          lockedUntil: Date.now() + 10 * 60 * 1000,
        });
        await this.authRepository.deleteEmailVerification(cleanEmail);
        throw new BadRequestException('Too many failed verification attempts. Please request a new code.');
      }
      this.otpAttempts.set(cleanEmail, { count: nextCount, lockedUntil: 0 });
      throw new BadRequestException('Invalid verification code. Please check and try again.');
    }

    this.otpAttempts.delete(cleanEmail);
    // Mark as verified
    await this.authRepository.markEmailVerified(cleanEmail);

    const verificationToken = this.jwtService.sign(
      { email: cleanEmail, isEmailVerified: true },
      { expiresIn: '1h' },
    );

    return {
      success: true,
      emailVerified: true,
      verificationToken,
      message: 'Email verified successfully!',
    };
  }

  /**
   * Registers a new Brand / Agency account and creates BrandProfile
   */
  async registerBrand(dto: RegisterBrandDto) {
    const cleanEmail = dto.email.trim().toLowerCase();

    // Enforce business email domain for Brands
    if (!isProfessionalEmail(cleanEmail)) {
      throw new BadRequestException(
        'Brands must register with an official business email address. Public mail domains like @gmail.com or @yahoo.com are not permitted.',
      );
    }

    // Enforce that email has been verified
    const verification = await this.authRepository.findEmailVerification(cleanEmail);
    if (!verification || !verification.isVerified || new Date(verification.expiresAt).getTime() <= Date.now()) {
      throw new BadRequestException('Please verify your email address before creating an account.');
    }

    const existingUser = await this.authRepository.findByEmail(cleanEmail);
    if (existingUser) {
      throw new ConflictException('An account with this email address already exists.');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);
    let user: any;
    try {
      user = await this.authRepository.createBrandUser({ ...dto, email: cleanEmail }, hashedPassword);
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new ConflictException('An account with this email address already exists.');
      }
      throw error;
    }

    if (!user) {
      throw new BadRequestException('Could not create brand account.');
    }

    // Clean up verification record
    await this.authRepository.deleteEmailVerification(cleanEmail);

    const payload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = this.jwtService.sign(payload, { jwtid: randomUUID() });

    return {
      accessToken,
      user: this.sanitizeUser(user),
    };
  }

  /**
   * Registers a new Influencer / Creator account and creates InfluencerProfile
   */
  async registerInfluencer(dto: RegisterInfluencerDto) {
    const cleanEmail = dto.email.trim().toLowerCase();

    // Enforce that email has been verified
    const verification = await this.authRepository.findEmailVerification(cleanEmail);
    if (!verification || !verification.isVerified || new Date(verification.expiresAt).getTime() <= Date.now()) {
      throw new BadRequestException('Please verify your email address before creating an account.');
    }

    const existingUser = await this.authRepository.findByEmail(cleanEmail);
    if (existingUser) {
      throw new ConflictException('An account with this email address already exists.');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);
    let user: any;
    try {
      user = await this.authRepository.createInfluencerUser({ ...dto, email: cleanEmail }, hashedPassword);
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new ConflictException('An account with this email address already exists.');
      }
      throw error;
    }

    if (!user) {
      throw new BadRequestException('Could not create influencer account.');
    }

    // Clean up verification record
    await this.authRepository.deleteEmailVerification(cleanEmail);

    const payload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = this.jwtService.sign(payload, { jwtid: randomUUID() });

    return {
      accessToken,
      user: this.sanitizeUser(user),
    };
  }

  /**
   * Brand specific login requiring BRAND role
   */
  async loginBrand(dto: LoginDto) {
    const user = await this.validateCredentials(dto);
    if (user.role !== UserRole.BRAND) {
      throw new UnauthorizedException('This account is registered as an Influencer. Please use Influencer login.');
    }
    const payload = { sub: user.id, email: user.email, role: user.role };
    return {
      accessToken: this.jwtService.sign(payload, { jwtid: randomUUID() }),
      user: this.sanitizeUser(user),
    };
  }

  /**
   * Influencer specific login requiring INFLUENCER role
   */
  async loginInfluencer(dto: LoginDto) {
    const user = await this.validateCredentials(dto);
    if (user.role !== UserRole.INFLUENCER) {
      throw new UnauthorizedException('This account is registered as a Brand. Please use Brand portal login.');
    }
    const payload = { sub: user.id, email: user.email, role: user.role };
    return {
      accessToken: this.jwtService.sign(payload, { jwtid: randomUUID() }),
      user: this.sanitizeUser(user),
    };
  }

  /**
   * Generic login for any registered role
   */
  async login(dto: LoginDto) {
    const user = await this.validateCredentials(dto);
    const payload = { sub: user.id, email: user.email, role: user.role };
    return {
      accessToken: this.jwtService.sign(payload, { jwtid: randomUUID() }),
      user: this.sanitizeUser(user),
    };
  }

  /**
   * Google OAuth 2.0 / Google Identity Services authentication & registration
   */
  async googleAuth(dto: GoogleAuthDto) {
    if (dto.role && ![UserRole.BRAND, UserRole.INFLUENCER].includes(dto.role as any)) {
      throw new BadRequestException('Choose Brand or Influencer to register.');
    }
    const clientId = this.getGoogleClientId();
    if (!clientId) throw new BadRequestException('Google sign-in is not configured.');
    let profile: Pick<TokenPayload, 'email' | 'email_verified' | 'sub' | 'name' | 'picture'> | undefined;
    try {
      if (dto.credential) {
        const ticket = await this.googleClient.verifyIdToken({ idToken: dto.credential, audience: clientId });
        profile = ticket.getPayload();
      } else if (dto.accessToken) {
        const info = await this.googleClient.getTokenInfo(dto.accessToken);
        if (info.aud !== clientId || !info.expiry_date || Number(info.expiry_date) <= Date.now()) {
          throw new Error('Invalid Google token audience or expiration');
        }
        const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${dto.accessToken}` }, signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) throw new Error('Google user info request failed');
        profile = await response.json();
      } else if (dto.code) {
        if (!this.getGoogleClientSecret()) throw new Error('Google client secret is not configured');
        const redirectUri = dto.redirectUri || this.configService.get<string>('GOOGLE_REDIRECT_URI') || 'http://localhost:3000/social/callback';
        const { tokens } = await this.googleClient.getToken({ code: dto.code, redirect_uri: redirectUri });
        if (!tokens.id_token) throw new Error('Google did not return an ID token');
        const ticket = await this.googleClient.verifyIdToken({ idToken: tokens.id_token, audience: clientId });
        profile = ticket.getPayload();
      }
    } catch {
      throw new UnauthorizedException('Google authentication failed. Please sign in again.');
    }
    if (!profile?.email || !profile.sub || profile.email_verified !== true) {
      throw new UnauthorizedException('A verified Google identity is required.');
    }
    const { email, name, picture: avatarUrl, sub: googleId } = profile;

    const cleanEmail = email.trim().toLowerCase();

    // 3. Search for existing user
    let user = await this.authRepository.findByEmail(cleanEmail);

    if (user) {
      // Existing user found -> successfully log in
      const payload = { sub: user.id, email: user.email, role: user.role };
      return {
        success: true,
        isNewUser: false,
        accessToken: this.jwtService.sign(payload, { jwtid: randomUUID() }),
        user: this.sanitizeUser(user),
      };
    }

    // 4. User does not exist yet
    // If the request was strictly a login attempt and no role was specified, notify frontend that registration is required
    if (dto.action === 'login' && !dto.role) {
      return {
        success: true,
        isNewUser: true,
        requiresRegistration: true,
        googleProfile: {
          email: cleanEmail,
          name: name || cleanEmail.split('@')[0],
          avatarUrl,
          googleId,
        },
        message: 'No Zerify account found for this Google email. Please complete registration by selecting your role.',
      };
    }

    // Otherwise create the new account
    const targetRole = dto.role || UserRole.INFLUENCER;

    if (targetRole === UserRole.BRAND && !isProfessionalEmail(cleanEmail)) {
      throw new BadRequestException(
        'Brands must register with an official business email (e.g. name@company.com). Public mail domains like @gmail.com are not permitted for Brand accounts.',
      );
    }

    user = await this.authRepository.createGoogleUser({
      email: cleanEmail,
      name: name || cleanEmail.split('@')[0],
      avatarUrl,
      googleId,
      role: targetRole,
    });

    if (!user) {
      throw new BadRequestException('Failed to create account with Google credentials.');
    }

    const payload = { sub: user.id, email: user.email, role: user.role };
    return {
      success: true,
      isNewUser: true,
      accessToken: this.jwtService.sign(payload, { jwtid: randomUUID() }),
      user: this.sanitizeUser(user),
    };
  }

  private getOAuthStateSecret(): string {
    const secret =
      this.configService?.get<string>('JWT_SECRET') ||
      this.configService?.get<string>('GOOGLE_CLIENT_SECRET') ||
      process.env.JWT_SECRET;
    if (!secret) {
      throw new BadRequestException('OAuth state signing secret is not configured');
    }
    return secret;
  }

  /**
   * Signs Google OAuth state with HMAC-SHA256 and short expiration to prevent CSRF/role forgery.
   */
  createGoogleOAuthState(payload: { role?: UserRole; action?: 'login' | 'register' }): string {
    const role =
      payload.role === UserRole.BRAND || payload.role === UserRole.INFLUENCER
        ? payload.role
        : undefined;
    const action = payload.action === 'register' ? 'register' : 'login';
    const body = Buffer.from(
      JSON.stringify({ role, action, iat: Date.now() }),
      'utf8',
    ).toString('base64url');
    const sig = createHmac('sha256', this.getOAuthStateSecret())
      .update(body)
      .digest('base64url');
    return `${body}.${sig}`;
  }

  /**
   * Verifies HMAC-signed Google OAuth state and rejects tampered/expired payloads.
   */
  verifyGoogleOAuthState(state?: string): { role?: UserRole; action: 'login' | 'register' } {
    if (!state || typeof state !== 'string' || !state.includes('.')) {
      throw new BadRequestException('Invalid or missing OAuth state');
    }
    const [body, sig] = state.split('.');
    if (!body || !sig) {
      throw new BadRequestException('Invalid OAuth state format');
    }
    const expectedSig = createHmac('sha256', this.getOAuthStateSecret())
      .update(body)
      .digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new BadRequestException('Invalid OAuth state signature');
    }

    let parsed: { role?: string; action?: string; iat?: number };
    try {
      parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    } catch {
      throw new BadRequestException('Corrupt OAuth state payload');
    }

    if (!parsed.iat || Date.now() - Number(parsed.iat) > 10 * 60 * 1000) {
      throw new BadRequestException('OAuth state has expired');
    }
    const role =
      parsed.role === UserRole.BRAND || parsed.role === UserRole.INFLUENCER
        ? (parsed.role as UserRole)
        : undefined;
    const action: 'login' | 'register' = parsed.action === 'register' ? 'register' : 'login';
    return { role, action };
  }

  /**
   * Generates Google OAuth 2.0 authorization URL
   */
  getGoogleAuthUrl(redirectUri: string, state: string): string {
    const clientId = this.getGoogleClientId();
    if (!clientId) {
      throw new BadRequestException(
        'Google Client ID is not configured. Please set GOOGLE_CLIENT_ID or YOUTUBE_CLIENT_ID.',
      );
    }

    const scopes = ['openid', 'profile', 'email'].join(' ');
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.searchParams.append('client_id', clientId);
    url.searchParams.append('redirect_uri', redirectUri);
    url.searchParams.append('response_type', 'code');
    url.searchParams.append('scope', scopes);
    url.searchParams.append('state', state);
    url.searchParams.append('access_type', 'offline');
    url.searchParams.append('prompt', 'select_account consent');

    return url.toString();
  }

  private async validateCredentials(dto: LoginDto) {
    const user = await this.authRepository.findByEmail(dto.email.trim().toLowerCase());
    if (!user || !user.password) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    return user;
  }

  private sanitizeUser(user: any) {
    const { password, ...sanitized } = user;
    return sanitized;
  }
}
