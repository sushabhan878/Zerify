import { Module } from '@nestjs/common';
import { PaymentModule } from '../payment/payment.module';
import { FileUploadModule } from '../file-upload/file-upload.module';
import { DeliverableAccessService } from './deliverable-access.service';
import { DeliverableAssetsService } from './deliverable-assets.service';
import { DeliverableEventsService } from './deliverable-events.service';
import { DeliverableWorkflowService } from './deliverable-workflow.service';
import { PrismaModule } from '../../database/prisma.module';
import { MessagingModule } from '../messaging/messaging.module';
import { CampaignController } from './campaign.controller';
import { ApplicationController } from './application.controller';
import { OfferController } from './offer.controller';
import { ParticipantController } from './participant.controller';
import { DeliverableController } from './deliverable.controller';
import { DiscoveryController } from './discovery.controller';

import { CampaignService } from './campaign.service';
import { CampaignLifecycleService } from './campaign-lifecycle.service';
import { ApplicationService } from './application.service';
import { OfferService } from './offer.service';
import { ParticipantService } from './participant.service';
import { DeliverableService } from './deliverable.service';
import { DiscoveryService } from './discovery.service';

import { CampaignRepository } from './campaign.repository';
import { CampaignOwnerGuard } from './guards/campaign-owner.guard';
import { ApplicationOwnerGuard } from './guards/application-owner.guard';

@Module({
  // MessagingModule provides OutboxService so application lifecycle changes can
  // enqueue their system messages inside the same transaction.
  imports: [PrismaModule, MessagingModule, FileUploadModule, PaymentModule],
  controllers: [
    DiscoveryController,
    CampaignController,
    ApplicationController,
    OfferController,
    ParticipantController,
    DeliverableController,
  ],
  providers: [
    DeliverableAccessService,
    DeliverableAssetsService,
    DeliverableEventsService,
    DeliverableWorkflowService,
    CampaignRepository,
    CampaignService,
    CampaignLifecycleService,
    ApplicationService,
    OfferService,
    ParticipantService,
    DeliverableService,
    DiscoveryService,
    CampaignOwnerGuard,
    ApplicationOwnerGuard,
  ],
  exports: [
    CampaignRepository,
    CampaignService,
    ApplicationService,
    OfferService,
    ParticipantService,
    DeliverableService,
    DiscoveryService,
  ],
})
export class CampaignModule {}
