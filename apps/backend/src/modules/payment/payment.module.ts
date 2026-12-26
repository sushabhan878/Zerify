import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../../database/prisma.module';
import { AuthModule } from '../auth/auth.module';

import { PaymentRepository } from './payment.repository';
import { LedgerService } from './ledger.service';
import { FeeEngine } from './fee-engine.service';
import { AuditService } from './audit.service';
import { PaymentService } from './payment.service';
import { PayoutService } from './payout.service';
import { PayoutReconciliationService } from './payout-reconciliation.service';
import { CampaignSettlementService } from './campaign-settlement.service';
import { CampaignFundingService } from './campaign-funding.service';
import { CampaignFinanceService } from './campaign-finance.service';
import { WebhookService } from './webhook.service';
import { DisputeService } from './dispute.service';
import { AdminFinanceService } from './admin-finance.service';

import { PaymentProviderFactory } from './providers/payment-provider.factory';
import { CashfreePaymentProvider } from './providers/cashfree/cashfree.provider';
import { PAYMENT_PROVIDER } from './payment-provider.interface';

import { PaymentController } from './payment.controller';
import { PayoutController } from './payout.controller';
import { DisputeController } from './dispute.controller';
import { WebhookController } from './webhook.controller';
import { AdminFinanceController } from './admin-finance.controller';

import { AdminGuard } from './guards/admin.guard';
import { PaymentOwnerGuard } from './guards/payment-owner.guard';
import { CampaignBrandGuard } from './guards/campaign-brand.guard';
import { PayoutAccessGuard } from './guards/payout-access.guard';
import { DisputeAccessGuard } from './guards/dispute-access.guard';
import { WalletController } from './wallet.controller';
import { WalletService } from './wallet.service';

/**
 * Payments & financials domain (TRD, PRD Zerify_Payment_Escrow_Architecture).
 *
 * The module owns collection, ledger, fees, campaign finance, payouts,
 * refunds, disputes, webhooks, audit, brand wallets, and the provider abstraction. All
 * money movement flows through the services here; controllers are thin and
 * guarded.
 */
@Module({
  imports: [PrismaModule, ConfigModule, AuthModule],
  controllers: [
    PaymentController,
    WalletController,
    PayoutController,
    DisputeController,
    WebhookController,
    AdminFinanceController,
  ],
  providers: [
    PaymentRepository,
    WalletService,
    LedgerService,
    FeeEngine,
    AuditService,
    PaymentService,
    PayoutService,
    PayoutReconciliationService,
    CampaignFinanceService,
    CampaignFundingService,
    CampaignSettlementService,
    WebhookService,
    DisputeService,
    AdminFinanceService,
    PaymentProviderFactory,
    CashfreePaymentProvider,
    {
      provide: PAYMENT_PROVIDER,
      useFactory: (factory: PaymentProviderFactory) => factory.getProvider('CASHFREE'),
      inject: [PaymentProviderFactory],
    },
    AdminGuard,
    PaymentOwnerGuard,
    CampaignBrandGuard,
    PayoutAccessGuard,
    DisputeAccessGuard,
  ],
  exports: [
    PaymentRepository,
    WalletService,
    PaymentService,
    PayoutService,
    CampaignFinanceService,
    CampaignFundingService,
    CampaignSettlementService,
    LedgerService,
    FeeEngine,
    AuditService,
    WebhookService,
    DisputeService,
  ],
})
export class PaymentModule {}
