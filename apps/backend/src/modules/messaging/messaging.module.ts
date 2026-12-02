import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from '../../database/prisma.module';
import { FileUploadModule } from '../file-upload/file-upload.module';
import { MessagingController } from './messaging.controller';
import { MessagingRepository } from './messaging.repository';
import { ConversationService } from './conversation.service';
import { MessageService } from './message.service';
import { AttachmentService } from './attachment.service';
import { PresenceService } from './presence.service';
import { OutboxService } from './outbox.service';
import { MessagingGateway } from './messaging.gateway';
import { MessagingBroadcaster } from './messaging-broadcaster';
import { ConversationParticipantGuard } from './guards/conversation-participant.guard';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { jwtOptions } from '../auth/jwt.config';

@Module({
  imports: [
    PrismaModule,
    FileUploadModule,
    ScheduleModule.forRoot(),
    // Same secret as the HTTP JwtStrategy — the gateway verifies handshakes itself.
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: jwtOptions,
    }),
  ],
  controllers: [MessagingController],
  providers: [
    MessagingRepository,
    MessagingBroadcaster,
    PresenceService,
    ConversationService,
    MessageService,
    AttachmentService,
    OutboxService,
    MessagingGateway,
    ConversationParticipantGuard,
  ],
  // OutboxService, ConversationService, and MessageService are exported for CampaignModule.
  exports: [OutboxService, ConversationService, MessageService, MessagingRepository],
})
export class MessagingModule {}
