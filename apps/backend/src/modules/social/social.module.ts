import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../../database/prisma.module';
import { jwtOptions } from '../auth/jwt.config';
import { SocialController } from './social.controller';
import { SocialService } from './social.service';
import { SocialRepository } from './social.repository';
import { SocialGateway } from './social.gateway';
import { SocialSyncScheduler } from './social-sync.scheduler';
import {
  MetaProvider,
  InstagramProvider,
  YoutubeProvider,
  TiktokProvider,
  LinkedinProvider,
  TwitterProvider,
  ThreadsProvider,
} from './providers';

@Module({
  imports: [
    PrismaModule,
    ConfigModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: jwtOptions,
    }),
  ],
  controllers: [SocialController],
  providers: [
    SocialService,
    SocialSyncScheduler,
    SocialRepository,
    SocialGateway,
    MetaProvider,
    InstagramProvider,
    YoutubeProvider,
    TiktokProvider,
    LinkedinProvider,
    TwitterProvider,
    ThreadsProvider,
  ],
  exports: [SocialService, SocialRepository, SocialGateway],
})
export class SocialModule {}

