import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthRepository } from './auth.repository';
import { JwtStrategy } from './strategies/jwt.strategy';
import { PrismaModule } from '../../database/prisma.module';
import { SocialModule } from '../social/social.module';
import { MailModule } from '../mail/mail.module';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PasswordRecoveryService } from './password-recovery.service';
import { OnboardingService } from './onboarding.service';
import { jwtOptions } from './jwt.config';

@Module({
  imports: [
    PrismaModule,
    SocialModule,
    MailModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: jwtOptions,
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, AuthRepository, JwtStrategy, PasswordRecoveryService, OnboardingService],
  exports: [AuthService, AuthRepository, PassportModule, JwtModule],
})
export class AuthModule {}
