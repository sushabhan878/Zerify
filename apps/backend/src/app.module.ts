import { requireSocialEncryptionSecret } from './modules/social/utils/crypto.util';
import { Module, OnModuleInit } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ReadCacheModule } from './common/cache/read-cache.module';
import { ReadCacheInterceptor } from './common/cache/read-cache.interceptor';
import { resolve } from 'path';
import { AppController } from './app.controller';
import { PrismaModule } from './database/prisma.module';
import { VipAccessModule } from './modules/vip-access/vip-access.module';
import { AuthModule } from './modules/auth/auth.module';
import { FileUploadModule } from './modules/file-upload/file-upload.module';
import { InfluencerModule } from './modules/influencer/influencer.module';
import { SocialModule } from './modules/social/social.module';
import { BrandModule } from './modules/brand/brand.module';
import { CampaignModule } from './modules/campaign/campaign.module';
import { MessagingModule } from './modules/messaging/messaging.module';
import { PaymentModule } from './modules/payment/payment.module';
import { ReviewModule } from './modules/review/review.module';
import { CurrencyModule } from './modules/currency/currency.module';
import { MailModule } from './modules/mail/mail.module';
import { BillingModule } from './modules/billing/billing.module';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { SensitiveFieldsInterceptor } from './common/interceptors/sensitive-fields.interceptor';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [resolve(__dirname, '../.env'), resolve(process.cwd(), '.env')],
    }),
    ReadCacheModule,
    PrismaModule,
    VipAccessModule,
    AuthModule,
    FileUploadModule,
    InfluencerModule,
    SocialModule,
    BrandModule,
    CampaignModule,
    MessagingModule,
    PaymentModule,
    ReviewModule,
    CurrencyModule,
    MailModule,
    BillingModule,
  ],
  controllers: [AppController],
  providers: [
    { provide: APP_INTERCEPTOR, useClass: SensitiveFieldsInterceptor },
    { provide: APP_INTERCEPTOR, useClass: ReadCacheInterceptor },
  ],
})
export class AppModule implements OnModuleInit {
  onModuleInit() {
    if (process.env.NODE_ENV === 'production') requireSocialEncryptionSecret();
  }
}

