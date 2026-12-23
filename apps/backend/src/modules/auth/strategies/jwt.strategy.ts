import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthRepository } from '../auth.repository';

import { ConfigService } from '@nestjs/config';
import { jwtOptions } from '../jwt.config';

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  aud?: string | string[];
  jti?: string;
  exp?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly authRepository: AuthRepository, config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      passReqToCallback: true,
      secretOrKey: jwtOptions(config).secret,
      algorithms: ['HS256'],
    });
  }

  async validate(request: Request & { sessionClaims?: JwtPayload }, payload: JwtPayload) {
    if (!payload || typeof payload.sub !== 'string' || !payload.sub || payload.aud) {
      throw new UnauthorizedException('Invalid access token');
    }
    if (payload.jti && await this.authRepository.isSessionRevoked(payload.jti)) {
      throw new UnauthorizedException('Session has expired');
    }
    request.sessionClaims = payload;
    const user = await this.authRepository.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException('User no longer exists or invalid token');
    }
    return user;
  }
}
