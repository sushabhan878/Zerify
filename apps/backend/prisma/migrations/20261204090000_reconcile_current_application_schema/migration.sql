-- Reconcile the schema after the historical campaign and deliverable migrations.

BEGIN;

-- CreateEnum
CREATE TYPE "AddMoneyPaymentStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'EXPIRED', 'REFUND_PENDING', 'REFUNDED');

-- CreateEnum
CREATE TYPE "WalletTransactionType" AS ENUM ('TOPUP', 'CAMPAIGN_DEBIT', 'REFUND', 'ADJUSTMENT');

-- CreateEnum
CREATE TYPE "WalletTransactionStatus" AS ENUM ('COMPLETED', 'PENDING', 'FAILED');

-- CreateEnum
CREATE TYPE "BillingProfileOwnerType" AS ENUM ('BRAND', 'CREATOR');

-- CreateEnum
CREATE TYPE "GstVerificationStatus" AS ENUM ('UNVERIFIED', 'PENDING', 'VERIFIED', 'INACTIVE', 'MISMATCH', 'FAILED', 'REVIEW_REQUIRED');

-- DropIndex
DROP INDEX "campaign_reviews_campaignId_reviewerUserId_reviewType_key";

-- AlterTable
ALTER TABLE "influencer_profiles" ADD COLUMN     "avgEngagementRate" DOUBLE PRECISION DEFAULT 0.0,
ADD COLUMN     "hearAboutUs" TEXT,
ADD COLUMN     "totalFollowers" INTEGER DEFAULT 0,
ADD COLUMN     "totalReach" INTEGER DEFAULT 0;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "emailVerifiedAt" TIMESTAMP(3),
ADD COLUMN     "isEmailVerified" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "email_verifications" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "currencies" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "symbol" TEXT,
    "numeric_code" TEXT,
    "decimal_digits" INTEGER NOT NULL DEFAULT 2,
    "symbol_position" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "provider" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "currencies_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "exchange_rates" (
    "id" TEXT NOT NULL,
    "base_currency" TEXT NOT NULL,
    "quote_currency" TEXT NOT NULL,
    "rate" DECIMAL(24,12) NOT NULL,
    "provider" TEXT NOT NULL,
    "rate_timestamp" TIMESTAMP(3) NOT NULL,
    "fetched_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3),

    CONSTRAINT "exchange_rates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "brand_wallets" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "balancePaise" BIGINT NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "brand_wallets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "add_money_payments" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'cashfree',
    "providerOrderId" TEXT NOT NULL,
    "providerPaymentId" TEXT,
    "providerSessionId" TEXT,
    "paymentUrl" TEXT,
    "amountPaise" BIGINT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" "AddMoneyPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "creditedAt" TIMESTAMP(3),
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "add_money_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wallet_transactions" (
    "id" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "paymentId" TEXT,
    "type" "WalletTransactionType" NOT NULL,
    "status" "WalletTransactionStatus" NOT NULL DEFAULT 'COMPLETED',
    "amountPaise" BIGINT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wallet_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cashfree_webhook_events" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'cashfree',
    "eventKey" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "payloadHash" TEXT NOT NULL,
    "payload" JSONB,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cashfree_webhook_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "billing_profiles" (
    "id" TEXT NOT NULL,
    "ownerType" "BillingProfileOwnerType" NOT NULL,
    "brandProfileId" TEXT,
    "influencerProfileId" TEXT,
    "legalName" TEXT NOT NULL,
    "tradeName" TEXT,
    "billingEmail" TEXT,
    "billingPhone" TEXT,
    "billingAddress" TEXT,
    "stateCode" TEXT,
    "stateName" TEXT,
    "countryCode" TEXT NOT NULL DEFAULT 'IN',
    "isDefault" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "billing_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gst_registrations" (
    "id" TEXT NOT NULL,
    "billingProfileId" TEXT NOT NULL,
    "gstin" TEXT NOT NULL,
    "legalName" TEXT,
    "tradeName" TEXT,
    "providerGstStatus" TEXT,
    "taxpayerType" TEXT,
    "businessConstitution" TEXT,
    "registrationDate" TEXT,
    "lastProviderUpdateDate" TEXT,
    "principalPlaceAddress" TEXT,
    "principalPlaceAddressJson" JSONB,
    "stateJurisdiction" TEXT,
    "centerJurisdiction" TEXT,
    "internalVerificationStatus" "GstVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "providerReferenceId" TEXT,
    "nameMatchScore" DOUBLE PRECISION,
    "isNameMatched" BOOLEAN NOT NULL DEFAULT false,
    "verifiedAt" TIMESTAMP(3),
    "lastAttemptAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "gst_registrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gst_verification_attempts" (
    "id" TEXT NOT NULL,
    "gstRegistrationId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'CASHFREE',
    "providerReferenceId" TEXT,
    "status" "GstVerificationStatus" NOT NULL,
    "failureCode" TEXT,
    "sanitizedMessage" TEXT,
    "responseMetadata" JSONB,
    "initiatedByUserId" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gst_verification_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "email_verifications_email_key" ON "email_verifications"("email");

-- CreateIndex
CREATE INDEX "email_verifications_email_idx" ON "email_verifications"("email");

-- CreateIndex
CREATE INDEX "idx_exchange_rates_pair" ON "exchange_rates"("base_currency", "quote_currency");

-- CreateIndex
CREATE INDEX "idx_exchange_rates_timestamp" ON "exchange_rates"("rate_timestamp");

-- CreateIndex
CREATE UNIQUE INDEX "exchange_rates_base_currency_quote_currency_provider_rate_t_key" ON "exchange_rates"("base_currency", "quote_currency", "provider", "rate_timestamp");

-- CreateIndex
CREATE UNIQUE INDEX "brand_wallets_brandId_key" ON "brand_wallets"("brandId");

-- CreateIndex
CREATE UNIQUE INDEX "add_money_payments_providerOrderId_key" ON "add_money_payments"("providerOrderId");

-- CreateIndex
CREATE INDEX "add_money_payments_brandId_createdAt_idx" ON "add_money_payments"("brandId", "createdAt");

-- CreateIndex
CREATE INDEX "add_money_payments_status_createdAt_idx" ON "add_money_payments"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "add_money_payments_brandId_idempotencyKey_key" ON "add_money_payments"("brandId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "wallet_transactions_paymentId_key" ON "wallet_transactions"("paymentId");

-- CreateIndex
CREATE INDEX "wallet_transactions_walletId_createdAt_idx" ON "wallet_transactions"("walletId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "cashfree_webhook_events_eventKey_key" ON "cashfree_webhook_events"("eventKey");

-- CreateIndex
CREATE INDEX "billing_profiles_brandProfileId_idx" ON "billing_profiles"("brandProfileId");

-- CreateIndex
CREATE INDEX "billing_profiles_influencerProfileId_idx" ON "billing_profiles"("influencerProfileId");

-- CreateIndex
CREATE INDEX "gst_registrations_gstin_idx" ON "gst_registrations"("gstin");

-- CreateIndex
CREATE INDEX "gst_registrations_internalVerificationStatus_idx" ON "gst_registrations"("internalVerificationStatus");

-- CreateIndex
CREATE UNIQUE INDEX "gst_registrations_billingProfileId_gstin_key" ON "gst_registrations"("billingProfileId", "gstin");

-- CreateIndex
CREATE INDEX "gst_verification_attempts_gstRegistrationId_idx" ON "gst_verification_attempts"("gstRegistrationId");

-- CreateIndex
CREATE INDEX "gst_verification_attempts_status_idx" ON "gst_verification_attempts"("status");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_reviews_campaignId_reviewerUserId_reviewType_revie_key" ON "campaign_reviews"("campaignId", "reviewerUserId", "reviewType", "revieweeInfluencerId", "revieweeBrandId");

-- AddForeignKey
ALTER TABLE "brand_wallets" ADD CONSTRAINT "brand_wallets_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "brand_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "add_money_payments" ADD CONSTRAINT "add_money_payments_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "brand_wallets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "brand_wallets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "add_money_payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "billing_profiles" ADD CONSTRAINT "billing_profiles_brandProfileId_fkey" FOREIGN KEY ("brandProfileId") REFERENCES "brand_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "billing_profiles" ADD CONSTRAINT "billing_profiles_influencerProfileId_fkey" FOREIGN KEY ("influencerProfileId") REFERENCES "influencer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gst_registrations" ADD CONSTRAINT "gst_registrations_billingProfileId_fkey" FOREIGN KEY ("billingProfileId") REFERENCES "billing_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gst_verification_attempts" ADD CONSTRAINT "gst_verification_attempts_gstRegistrationId_fkey" FOREIGN KEY ("gstRegistrationId") REFERENCES "gst_registrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
