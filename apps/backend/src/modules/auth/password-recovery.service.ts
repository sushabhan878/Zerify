import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHmac } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { MailService } from '../mail/mail.service';
import { AuthRepository } from './auth.repository';
import { jwtOptions } from './jwt.config';

const RESET_AUDIENCE = 'zerify-password-recovery';
const RESET_LIFETIME_MINUTES = 20;
const INVALID_LINK = 'This reset link is invalid or expired. Request a new link.';

interface PasswordAccount {
  id: string;
  email: string;
  password: string;
}

@Injectable()
export class PasswordRecoveryService {
  private readonly logger = new Logger(PasswordRecoveryService.name);

  constructor(
    private readonly accounts: AuthRepository,
    private readonly mail: MailService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async request(email: string) {
    const account = await this.accounts.findPasswordAccount({ email });
    if (account?.password) {
      void this.sendLink(account).catch(() => this.logger.warn('Password reset link delivery failed'));
    }
    return { accepted: true };
  }

  async complete(token: string, password: string) {
    if (Buffer.byteLength(password, 'utf8') > 72) {
      throw new BadRequestException('The password must be at most 72 bytes.');
    }

    const claims = this.jwt.decode<{ sub?: unknown }>(token);
    if (!claims || typeof claims.sub !== 'string' || claims.sub.length > 128) {
      throw new BadRequestException(INVALID_LINK);
    }

    const account = await this.accounts.findPasswordAccount({ id: claims.sub });
    if (!account?.password) throw new BadRequestException(INVALID_LINK);

    try {
      await this.jwt.verifyAsync(token, {
        secret: this.secretFor(account),
        audience: RESET_AUDIENCE,
        algorithms: ['HS256'],
        subject: account.id,
        maxAge: `${RESET_LIFETIME_MINUTES}m`,
      });
    } catch {
      throw new BadRequestException(INVALID_LINK);
    }

    const changed = await this.accounts.replacePassword(account.id, account.password, await bcrypt.hash(password, 12));
    if (!changed) throw new BadRequestException(INVALID_LINK);
    return { success: true };
  }

  private secretFor(account: PasswordAccount) {
    // The reset credential uses a separate key that changes with the account's password.
    return createHmac('sha256', jwtOptions(this.config).secret)
      .update(JSON.stringify([RESET_AUDIENCE, account.id, account.email, account.password]))
      .digest('hex');
  }

  private async sendLink(account: PasswordAccount) {
    const url = new URL('/reset-password', this.config.get<string>('FRONTEND_URL') || 'http://localhost:3000');
    const token = await this.jwt.signAsync({}, {
      secret: this.secretFor(account),
      subject: account.id,
      audience: RESET_AUDIENCE,
      expiresIn: `${RESET_LIFETIME_MINUTES}m`,
    });
    url.hash = new URLSearchParams({ token }).toString();
    const result = await this.mail.sendPasswordResetLink(account.email, url.toString(), RESET_LIFETIME_MINUTES);
    if (!result.success) this.logger.warn('Password reset link delivery failed');
  }
}
