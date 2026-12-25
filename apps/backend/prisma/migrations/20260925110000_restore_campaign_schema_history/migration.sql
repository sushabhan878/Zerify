-- Restore the schema recorded just before the deliverable workflow migration.
-- Existing databases managed with db push require baselining. See docs/Deployment.md.

BEGIN;

-- An initial-schema database can have creator data in retired fields. Stop
-- before changing its schema so the operator can preserve it during cutover.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM "influencer_profiles"
        WHERE "category" IS NOT NULL OR "contactInfo" IS NOT NULL
            OR "openToAffiliate" OR "openToUgc"
            OR "platform" IS DISTINCT FROM 'Instagram'
    ) THEN
        RAISE EXCEPTION 'Legacy creator fields contain data. Preserve those records before baselining.';
    END IF;
END
$$;

-- CreateEnum
CREATE TYPE "SocialPlatform" AS ENUM ('META', 'INSTAGRAM', 'FACEBOOK', 'THREADS', 'YOUTUBE', 'TIKTOK', 'LINKEDIN', 'TWITTER');

-- CreateEnum
CREATE TYPE "SocialAccountStatus" AS ENUM ('CONNECTED', 'DISCONNECTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "DemographicType" AS ENUM ('AGE_GENDER', 'COUNTRY', 'CITY', 'LOCALE');

-- CreateEnum
CREATE TYPE "MediaType" AS ENUM ('IMAGE', 'VIDEO', 'CAROUSEL', 'REEL', 'STORY');

-- CreateEnum
CREATE TYPE "SyncTarget" AS ENUM ('PROFILE_METADATA', 'AUDIENCE_DEMOGRAPHICS', 'ACCOUNT_PERFORMANCE', 'MEDIA_CONTENT');

-- CreateEnum
CREATE TYPE "SyncStatus" AS ENUM ('IDLE', 'QUEUED', 'SYNCING', 'RUNNING', 'SUCCESS', 'PARTIAL_SUCCESS', 'FAILED', 'PAUSED', 'RATE_LIMITED', 'REAUTHORIZATION_REQUIRED');

-- CreateEnum
CREATE TYPE "CampaignStatus" AS ENUM ('DRAFT', 'OPEN', 'FILLING', 'ACTIVE', 'COMPLETED', 'CANCELLED', 'PAUSED');

-- CreateEnum
CREATE TYPE "CampaignObjective" AS ENUM ('BRAND_AWARENESS', 'PRODUCT_LAUNCH', 'WEBSITE_TRAFFIC', 'APP_INSTALLS', 'LEAD_GENERATION', 'SALES_CONVERSIONS', 'UGC_CREATION', 'SOCIAL_GROWTH', 'EVENT_PROMOTION', 'OTHER');

-- CreateEnum
CREATE TYPE "PaymentModel" AS ENUM ('FIXED', 'NEGOTIABLE', 'RANGE', 'PERFORMANCE_BASED', 'COMMISSION', 'BARTER', 'HYBRID');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('APPLIED', 'UNDER_REVIEW', 'SHORTLISTED', 'REJECTED', 'WITHDRAWN', 'EXPIRED', 'OFFER_SENT', 'OFFER_ACCEPTED', 'OFFER_DECLINED', 'OFFER_EXPIRED');

-- CreateEnum
CREATE TYPE "OfferStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'OFFER_EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ParticipantStatus" AS ENUM ('CONFIRMED', 'PARTICIPANT_ACTIVE', 'PARTICIPANT_COMPLETED', 'PARTICIPANT_CANCELLED');

-- CreateEnum
CREATE TYPE "DeliverableStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'SUBMITTED', 'REVISION_REQUESTED', 'APPROVED', 'READY_TO_PUBLISH', 'PUBLISHED', 'VERIFIED', 'DELIVERABLE_REJECTED');

-- CreateEnum
CREATE TYPE "EligibilityResult" AS ENUM ('ELIGIBLE', 'PARTIALLY_ELIGIBLE', 'NOT_ELIGIBLE');

-- CreateEnum
CREATE TYPE "CampaignPaymentType" AS ENUM ('CAMPAIGN_FUNDING', 'PARTICIPANT_ALLOCATION', 'PAYOUT', 'REFUND');

-- CreateEnum
CREATE TYPE "CampaignPaymentStatus" AS ENUM ('PAYMENT_PENDING', 'PROCESSING', 'FUNDED', 'HELD', 'RELEASED', 'PAYMENT_FAILED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "ReviewType" AS ENUM ('BRAND_TO_INFLUENCER', 'INFLUENCER_TO_BRAND');

-- CreateEnum
CREATE TYPE "CampaignReviewStatus" AS ENUM ('PENDING', 'SUBMITTED');

-- CreateEnum
CREATE TYPE "ConversationType" AS ENUM ('DIRECT', 'COLLABORATION', 'CAMPAIGN');

-- CreateEnum
CREATE TYPE "MessageType" AS ENUM ('TEXT', 'FILE', 'IMAGE', 'SYSTEM');

-- CreateEnum
CREATE TYPE "AttachmentStatus" AS ENUM ('PENDING', 'SCANNING', 'AVAILABLE', 'BLOCKED', 'FAILED');

-- CreateEnum
CREATE TYPE "OutboxStatus" AS ENUM ('PENDING', 'PROCESSING', 'PROCESSED', 'FAILED');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PROCESSING', 'SUCCESSFUL', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RefundStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PayoutStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "LedgerDirection" AS ENUM ('DEBIT', 'CREDIT');

-- CreateEnum
CREATE TYPE "FinancialAccountType" AS ENUM ('BRAND_FUNDS', 'CAMPAIGN_FUNDS', 'INFLUENCER_PAYABLE', 'PLATFORM_REVENUE', 'REFUNDS', 'TAX_PAYABLE', 'FEES', 'PAYMENT_CLEARING');

-- CreateEnum
CREATE TYPE "WebhookProcessingStatus" AS ENUM ('PENDING', 'PROCESSING', 'PROCESSED', 'FAILED', 'DEAD_LETTER');

-- CreateEnum
CREATE TYPE "DisputeStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'WAITING_FOR_COMPANY', 'WAITING_FOR_INFLUENCER', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "DisputeResolution" AS ENUM ('REFUND_COMPANY', 'RELEASE_INFLUENCER', 'SPLIT', 'NO_ACTION');

-- CreateEnum
CREATE TYPE "DisputeOpenedBy" AS ENUM ('COMPANY', 'INFLUENCER');

-- AlterTable
ALTER TABLE "brand_profiles" ADD COLUMN     "brandValues" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "campaignBudget" TEXT,
ADD COLUMN     "campaignFrequency" TEXT,
ADD COLUMN     "completionPercentage" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "creatorLocations" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "creatorTiers" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "currency" TEXT DEFAULT 'INR',
ADD COLUMN     "description" TEXT,
ADD COLUMN     "escrowSetup" JSONB,
ADD COLUMN     "foundedYear" TEXT,
ADD COLUMN     "industry" TEXT,
ADD COLUMN     "isOnboardingCompleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "location" TEXT,
ADD COLUMN     "minEngagementRate" DOUBLE PRECISION DEFAULT 0.0,
ADD COLUMN     "preferredCreatorGender" TEXT DEFAULT 'Any',
ADD COLUMN     "primaryGoals" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "socialLinks" JSONB,
ADD COLUMN     "targetAudience" JSONB,
ADD COLUMN     "targetPlatforms" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "verifiedOnly" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "influencer_profiles" DROP COLUMN "category",
DROP COLUMN "contactInfo",
DROP COLUMN "openToAffiliate",
DROP COLUMN "openToUgc",
DROP COLUMN "platform",
ADD COLUMN     "availableForBarter" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "availableForRelocation" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "collaborationTypes" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "completionPercentage" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "contentLanguages" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "currency" TEXT DEFAULT 'INR',
ADD COLUMN     "dob" TIMESTAMP(3),
ADD COLUMN     "isOnboardingCompleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "location" TEXT,
ADD COLUMN     "minPricePerReel" DOUBLE PRECISION,
ADD COLUMN     "niches" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "phoneCode" TEXT DEFAULT '+1',
ADD COLUMN     "phoneNumber" TEXT,
ADD COLUMN     "responseTime" TEXT DEFAULT 'Within 24 hours';

-- CreateTable
CREATE TABLE "brand_products" (
    "id" TEXT NOT NULL,
    "brandProfileId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "imageUrl" TEXT,
    "productUrl" TEXT,
    "category" TEXT,
    "price" TEXT,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "brand_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saved_creators" (
    "id" TEXT NOT NULL,
    "brandProfileId" TEXT NOT NULL,
    "influencerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_creators_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "influencer_past_deliverables" (
    "id" TEXT NOT NULL,
    "influencerId" TEXT NOT NULL,
    "title" TEXT,
    "brandName" TEXT,
    "contentType" TEXT,
    "contentUrl" TEXT NOT NULL,
    "metrics" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "influencer_past_deliverables_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "influencer_payment_details" (
    "id" TEXT NOT NULL,
    "influencerId" TEXT NOT NULL,
    "bankName" TEXT,
    "accountNumber" TEXT,
    "ifscCode" TEXT,
    "paypalEmail" TEXT,
    "upiId" TEXT,
    "panTaxId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "influencer_payment_details_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_accounts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "platform" "SocialPlatform" NOT NULL,
    "platformUserId" TEXT NOT NULL,
    "accountType" TEXT DEFAULT 'PERSONAL',
    "username" TEXT,
    "handle" TEXT,
    "avatar" TEXT,
    "followerCount" INTEGER,
    "engagementRate" DOUBLE PRECISION,
    "profileUrl" TEXT,
    "isVerified" BOOLEAN,
    "accessToken" TEXT NOT NULL,
    "refreshToken" TEXT,
    "expiresAt" TIMESTAMP(3),
    "status" "SocialAccountStatus" NOT NULL DEFAULT 'CONNECTED',
    "connectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "tokenType" TEXT DEFAULT 'BEARER',
    "issuedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "lastRefreshedAt" TIMESTAMP(3),
    "nextRefreshAt" TIMESTAMP(3),
    "refreshMethod" TEXT,
    "tokenStatus" TEXT DEFAULT 'ACTIVE',
    "scopes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "lastTokenError" TEXT,
    "customData" JSONB,

    CONSTRAINT "social_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_profile_metadata" (
    "id" TEXT NOT NULL,
    "socialAccountId" TEXT NOT NULL,
    "username" TEXT,
    "displayName" TEXT,
    "avatarUrl" TEXT,
    "bio" TEXT,
    "website" TEXT,
    "profileUrl" TEXT,
    "email" TEXT,
    "country" TEXT,
    "customUrl" TEXT,
    "isVerified" BOOLEAN,
    "followerCount" INTEGER,
    "followingCount" INTEGER,
    "mediaCount" INTEGER,
    "category" TEXT,
    "extraMetrics" JSONB,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_profile_metadata_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_audience_genders" (
    "id" TEXT NOT NULL,
    "socialAccountId" TEXT NOT NULL,
    "gender" TEXT NOT NULL,
    "label" TEXT,
    "count" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "percentage" DOUBLE PRECISION,
    "rawData" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_audience_genders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_audience_age_groups" (
    "id" TEXT NOT NULL,
    "socialAccountId" TEXT NOT NULL,
    "ageRange" TEXT NOT NULL,
    "label" TEXT,
    "count" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "percentage" DOUBLE PRECISION,
    "rawData" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_audience_age_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_audience_countries" (
    "id" TEXT NOT NULL,
    "socialAccountId" TEXT NOT NULL,
    "countryCode" TEXT NOT NULL,
    "countryName" TEXT,
    "count" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "percentage" DOUBLE PRECISION,
    "rawData" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_audience_countries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_audience_cities" (
    "id" TEXT NOT NULL,
    "socialAccountId" TEXT NOT NULL,
    "cityName" TEXT NOT NULL,
    "countryCode" TEXT,
    "count" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "percentage" DOUBLE PRECISION,
    "rawData" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_audience_cities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_audience_locales" (
    "id" TEXT NOT NULL,
    "socialAccountId" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "label" TEXT,
    "count" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "percentage" DOUBLE PRECISION,
    "rawData" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_audience_locales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_account_performance" (
    "id" TEXT NOT NULL,
    "socialAccountId" TEXT NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL,
    "period" TEXT DEFAULT 'day',
    "source" TEXT,
    "reach" INTEGER,
    "impressions" INTEGER,
    "profileViews" INTEGER,
    "websiteClicks" INTEGER,
    "accountsEngaged" INTEGER,
    "totalInteractions" INTEGER,
    "views" INTEGER,
    "likes" INTEGER,
    "comments" INTEGER,
    "shares" INTEGER,
    "saves" INTEGER,
    "replies" INTEGER,
    "follows" INTEGER,
    "unfollows" INTEGER,
    "profileLinksTaps" INTEGER,
    "followerCount" INTEGER,
    "engagementRate" DOUBLE PRECISION,
    "rawMetrics" JSONB,
    "extraMetrics" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "social_account_performance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_media_contents" (
    "id" TEXT NOT NULL,
    "socialAccountId" TEXT NOT NULL,
    "platformMediaId" TEXT NOT NULL,
    "mediaType" "MediaType" NOT NULL DEFAULT 'IMAGE',
    "mediaProductType" TEXT,
    "title" TEXT,
    "caption" TEXT,
    "permalink" TEXT,
    "shortcode" TEXT,
    "thumbnailUrl" TEXT,
    "mediaUrl" TEXT,
    "duration" INTEGER,
    "publishedAt" TIMESTAMP(3),
    "likeCount" INTEGER DEFAULT 0,
    "commentCount" INTEGER DEFAULT 0,
    "shareCount" INTEGER DEFAULT 0,
    "saveCount" INTEGER DEFAULT 0,
    "playCount" INTEGER DEFAULT 0,
    "reach" INTEGER,
    "impressions" INTEGER,
    "isCommentEnabled" BOOLEAN,
    "isSharedToFeed" BOOLEAN,
    "altText" TEXT,
    "videoViewTotalTime" DOUBLE PRECISION,
    "avgWatchTime" DOUBLE PRECISION,
    "rawPayload" JSONB,
    "extraMetrics" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_media_contents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_sync_states" (
    "id" TEXT NOT NULL,
    "socialAccountId" TEXT NOT NULL,
    "target" "SyncTarget" NOT NULL,
    "lastStartedAt" TIMESTAMP(3),
    "lastCompletedAt" TIMESTAMP(3),
    "lastSyncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSuccessAt" TIMESTAMP(3),
    "nextSyncAt" TIMESTAMP(3),
    "nextSyncDueAt" TIMESTAMP(3),
    "syncStatus" "SyncStatus" NOT NULL DEFAULT 'IDLE',
    "lastError" TEXT,
    "lastErrorCode" TEXT,
    "lastErrorAt" TIMESTAMP(3),
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "nextRetryAt" TIMESTAMP(3),
    "recordsSynced" INTEGER,
    "syncWindowStart" TIMESTAMP(3),
    "syncWindowEnd" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_sync_states_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaigns" (
    "id" TEXT NOT NULL,
    "brandProfileId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "objective" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "description" TEXT,
    "industry" TEXT,
    "coverImageUrl" TEXT,
    "status" "CampaignStatus" NOT NULL DEFAULT 'DRAFT',
    "platforms" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "budgetTotalAmount" DOUBLE PRECISION,
    "budgetCurrency" TEXT DEFAULT 'INR',
    "budgetPaymentModel" "PaymentModel" DEFAULT 'FIXED',
    "budgetMinPerInfluencer" DOUBLE PRECISION,
    "budgetMaxPerInfluencer" DOUBLE PRECISION,
    "performanceMetric" TEXT,
    "performanceRate" DOUBLE PRECISION,
    "barterItems" TEXT,
    "shippingCovered" BOOLEAN,
    "targetParticipants" INTEGER NOT NULL DEFAULT 1,
    "maxParticipants" INTEGER NOT NULL DEFAULT 1,
    "autoCloseWhenFilled" BOOLEAN NOT NULL DEFAULT false,
    "contentGuidelines" JSONB,
    "applicationDeadline" TIMESTAMP(3),
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "applicationsClosedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_products" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "productType" TEXT,
    "landingPageUrl" TEXT,
    "coverImageUrl" TEXT,
    "hasFreeProduct" BOOLEAN NOT NULL DEFAULT false,
    "freeProductValue" DOUBLE PRECISION,
    "shippingDetails" TEXT,
    "productInstructions" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaign_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_requirements" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "strictEligibility" BOOLEAN NOT NULL DEFAULT false,
    "minFollowers" INTEGER,
    "minEngagementRate" DOUBLE PRECISION,
    "verifiedOnly" BOOLEAN NOT NULL DEFAULT false,
    "targetCountries" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "targetGenders" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "targetLanguages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "targetAgeGroup" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "audienceCountries" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaign_requirements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_deliverables" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "platform" TEXT,
    "type" TEXT NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "dueDate" TIMESTAMP(3),
    "requiredCta" TEXT,
    "mandatoryHashtags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "mandatoryMentions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "instructions" TEXT,
    "revisionLimit" INTEGER NOT NULL DEFAULT 2,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaign_deliverables_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_applications" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "influencerProfileId" TEXT NOT NULL,
    "socialAccountId" TEXT NOT NULL,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'APPLIED',
    "applicationMessage" TEXT,
    "proposedAmount" DOUBLE PRECISION,
    "proposedCurrency" TEXT DEFAULT 'INR',
    "contentIdea" TEXT,
    "portfolioUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "matchSnapshot" JSONB,
    "profileSnapshot" JSONB,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNotes" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "withdrawnAt" TIMESTAMP(3),
    "rejectedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaign_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_offers" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "influencerProfileId" TEXT NOT NULL,
    "status" "OfferStatus" NOT NULL DEFAULT 'PENDING',
    "compensationAmount" DOUBLE PRECISION NOT NULL,
    "compensationCurrency" TEXT NOT NULL DEFAULT 'INR',
    "compensationPaymentModel" "PaymentModel" NOT NULL DEFAULT 'FIXED',
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "responseDeadline" TIMESTAMP(3),
    "termsSnapshot" JSONB,
    "customNotes" TEXT,
    "sentBy" TEXT,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaign_offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_participants" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "influencerProfileId" TEXT NOT NULL,
    "socialAccountId" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "status" "ParticipantStatus" NOT NULL DEFAULT 'CONFIRMED',
    "agreedAmount" DOUBLE PRECISION NOT NULL,
    "agreedCurrency" TEXT NOT NULL DEFAULT 'INR',
    "agreedPaymentModel" "PaymentModel" NOT NULL DEFAULT 'FIXED',
    "allocationStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaign_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "participant_deliverables" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "platform" TEXT,
    "type" TEXT NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "dueDate" TIMESTAMP(3),
    "status" "DeliverableStatus" NOT NULL DEFAULT 'PENDING',
    "contentUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "submissionNotes" TEXT,
    "submittedAt" TIMESTAMP(3),
    "reviewStatus" TEXT,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewComments" TEXT,
    "revisionCount" INTEGER NOT NULL DEFAULT 0,
    "publishedUrl" TEXT,
    "publishedAt" TIMESTAMP(3),
    "proofUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "verifiedAt" TIMESTAMP(3),
    "verifiedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "participant_deliverables_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deliverable_revisions" (
    "id" TEXT NOT NULL,
    "deliverableId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "submittedBy" TEXT,
    "files" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "reviewComments" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deliverable_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_payments" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "influencerProfileId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "type" "CampaignPaymentType" NOT NULL DEFAULT 'PARTICIPANT_ALLOCATION',
    "status" "CampaignPaymentStatus" NOT NULL DEFAULT 'PAYMENT_PENDING',
    "provider" TEXT,
    "providerTransactionId" TEXT,
    "releaseCondition" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaign_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" TEXT NOT NULL,
    "influencerProfileId" TEXT NOT NULL,
    "brandProfileId" TEXT,
    "author" TEXT NOT NULL,
    "authorAvatarUrl" TEXT,
    "authorLetter" TEXT,
    "authorBg" TEXT,
    "orderType" TEXT,
    "rating" DOUBLE PRECISION NOT NULL DEFAULT 5.0,
    "communicationRating" DOUBLE PRECISION DEFAULT 5.0,
    "timelinessRating" DOUBLE PRECISION DEFAULT 5.0,
    "satisfactionRating" DOUBLE PRECISION DEFAULT 5.0,
    "comment" TEXT NOT NULL,
    "isVerified" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_questions" (
    "id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "category" TEXT,
    "reviewType" "ReviewType" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "review_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_reviews" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "reviewType" "ReviewType" NOT NULL,
    "reviewerUserId" TEXT,
    "reviewerBrandId" TEXT,
    "reviewerInfluencerId" TEXT,
    "revieweeInfluencerId" TEXT,
    "revieweeBrandId" TEXT,
    "overallRating" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "comment" TEXT,
    "status" "CampaignReviewStatus" NOT NULL DEFAULT 'PENDING',
    "submittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaign_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_ratings" (
    "id" TEXT NOT NULL,
    "reviewId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_ratings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "influencer_brand_partners" (
    "id" TEXT NOT NULL,
    "influencerProfileId" TEXT NOT NULL,
    "brandProfileId" TEXT NOT NULL,
    "relationshipTag" TEXT NOT NULL DEFAULT 'COMPLETED',
    "totalDeals" INTEGER NOT NULL DEFAULT 1,
    "totalPaid" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "lastWorked" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "contactPerson" TEXT,
    "contactRole" TEXT DEFAULT 'Brand Partnerships Lead',
    "notes" TEXT,
    "rating" DOUBLE PRECISION DEFAULT 5.0,
    "pastCampaignsList" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "influencer_brand_partners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversations" (
    "id" TEXT NOT NULL,
    "type" "ConversationType" NOT NULL DEFAULT 'DIRECT',
    "createdById" TEXT NOT NULL,
    "campaignId" TEXT,
    "applicationId" TEXT,
    "lastMessageId" TEXT,
    "lastMessageAt" TIMESTAMP(3),
    "messageSequence" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversation_participants" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "userType" "UserRole" NOT NULL,
    "lastReadMessageId" TEXT,
    "lastReadAt" TIMESTAMP(3),
    "unreadCount" INTEGER NOT NULL DEFAULT 0,
    "muted" BOOLEAN NOT NULL DEFAULT false,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversation_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "senderId" TEXT,
    "type" "MessageType" NOT NULL DEFAULT 'TEXT',
    "content" TEXT,
    "metadata" JSONB,
    "clientMessageId" TEXT,
    "sequenceNumber" INTEGER NOT NULL,
    "systemEvent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_attachments" (
    "id" TEXT NOT NULL,
    "messageId" TEXT,
    "conversationId" TEXT NOT NULL,
    "uploaderId" TEXT NOT NULL,
    "objectKey" TEXT NOT NULL,
    "publicId" TEXT,
    "resourceType" TEXT NOT NULL DEFAULT 'auto',
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "status" "AttachmentStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "message_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outbox_events" (
    "id" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "aggregateId" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "OutboxStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "outbox_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zerify_payments" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "brandProfileId" TEXT,
    "campaignId" TEXT,
    "provider" TEXT NOT NULL,
    "providerOrderId" TEXT,
    "providerPaymentId" TEXT,
    "providerSessionId" TEXT,
    "amountMinor" BIGINT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "paymentMethod" TEXT,
    "failureCode" TEXT,
    "failureReason" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "zerify_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zerify_refunds" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerRefundId" TEXT,
    "amountMinor" BIGINT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" "RefundStatus" NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "zerify_refunds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financial_accounts" (
    "id" TEXT NOT NULL,
    "ownerType" TEXT NOT NULL,
    "ownerId" TEXT,
    "accountType" "FinancialAccountType" NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "financial_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_transactions" (
    "id" TEXT NOT NULL,
    "referenceType" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "description" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "zerifyPaymentId" TEXT,

    CONSTRAINT "ledger_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_entries" (
    "id" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "direction" "LedgerDirection" NOT NULL,
    "amountMinor" BIGINT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_finances" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "grossBudgetMinor" BIGINT NOT NULL DEFAULT 0,
    "fundedAmountMinor" BIGINT NOT NULL DEFAULT 0,
    "committedAmountMinor" BIGINT NOT NULL DEFAULT 0,
    "influencerPayableMinor" BIGINT NOT NULL DEFAULT 0,
    "platformFeeMinor" BIGINT NOT NULL DEFAULT 0,
    "taxAmountMinor" BIGINT NOT NULL DEFAULT 0,
    "refundedAmountMinor" BIGINT NOT NULL DEFAULT 0,
    "paidOutAmountMinor" BIGINT NOT NULL DEFAULT 0,
    "remainingAmountMinor" BIGINT NOT NULL DEFAULT 0,
    "isFunded" BOOLEAN NOT NULL DEFAULT false,
    "fundedAt" TIMESTAMP(3),
    "feePlanId" TEXT,
    "feeRatePercent" DOUBLE PRECISION,
    "feeCalculationSnapshot" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaign_finances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payout_beneficiaries" (
    "id" TEXT NOT NULL,
    "influencerProfileId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerBeneficiaryId" TEXT,
    "kycStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "beneficiaryStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "accountHolderName" TEXT,
    "bankName" TEXT,
    "accountLast4" TEXT,
    "ifscCode" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payout_beneficiaries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zerify_payouts" (
    "id" TEXT NOT NULL,
    "influencerProfileId" TEXT NOT NULL,
    "campaignId" TEXT,
    "beneficiaryId" TEXT,
    "provider" TEXT NOT NULL,
    "providerPayoutId" TEXT,
    "amountMinor" BIGINT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" "PayoutStatus" NOT NULL DEFAULT 'PENDING',
    "failureCode" TEXT,
    "failureReason" TEXT,
    "grossAmountMinor" BIGINT,
    "tdsAmountMinor" BIGINT,
    "netPayoutMinor" BIGINT,
    "taxCategory" TEXT,
    "invoiceReference" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "metadata" JSONB,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastAttemptAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "zerify_payouts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhook_events" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "providerEventId" TEXT,
    "eventHash" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "signatureValid" BOOLEAN NOT NULL,
    "processingStatus" "WebhookProcessingStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "webhook_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "disputes" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "campaignId" TEXT,
    "influencerProfileId" TEXT,
    "brandProfileId" TEXT,
    "openedBy" "DisputeOpenedBy" NOT NULL,
    "openedByUserId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "description" TEXT,
    "evidence" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "requestedResolution" "DisputeResolution",
    "status" "DisputeStatus" NOT NULL DEFAULT 'OPEN',
    "adminDecision" "DisputeResolution",
    "adminDecisionNotes" TEXT,
    "resolvedBy" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "disputes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financial_audit_logs" (
    "id" TEXT NOT NULL,
    "actorType" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "previousStatus" TEXT,
    "newStatus" TEXT,
    "metadata" JSONB,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "financial_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "saved_creators_brandProfileId_influencerId_key" ON "saved_creators"("brandProfileId", "influencerId");

-- CreateIndex
CREATE UNIQUE INDEX "influencer_payment_details_influencerId_key" ON "influencer_payment_details"("influencerId");

-- CreateIndex
CREATE UNIQUE INDEX "social_accounts_userId_platform_platformUserId_key" ON "social_accounts"("userId", "platform", "platformUserId");

-- CreateIndex
CREATE UNIQUE INDEX "social_profile_metadata_socialAccountId_key" ON "social_profile_metadata"("socialAccountId");

-- CreateIndex
CREATE INDEX "social_audience_genders_socialAccountId_idx" ON "social_audience_genders"("socialAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "social_audience_genders_socialAccountId_gender_key" ON "social_audience_genders"("socialAccountId", "gender");

-- CreateIndex
CREATE INDEX "social_audience_age_groups_socialAccountId_idx" ON "social_audience_age_groups"("socialAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "social_audience_age_groups_socialAccountId_ageRange_key" ON "social_audience_age_groups"("socialAccountId", "ageRange");

-- CreateIndex
CREATE INDEX "social_audience_countries_socialAccountId_idx" ON "social_audience_countries"("socialAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "social_audience_countries_socialAccountId_countryCode_key" ON "social_audience_countries"("socialAccountId", "countryCode");

-- CreateIndex
CREATE INDEX "social_audience_cities_socialAccountId_idx" ON "social_audience_cities"("socialAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "social_audience_cities_socialAccountId_cityName_key" ON "social_audience_cities"("socialAccountId", "cityName");

-- CreateIndex
CREATE INDEX "social_audience_locales_socialAccountId_idx" ON "social_audience_locales"("socialAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "social_audience_locales_socialAccountId_locale_key" ON "social_audience_locales"("socialAccountId", "locale");

-- CreateIndex
CREATE UNIQUE INDEX "social_account_performance_socialAccountId_recordedAt_key" ON "social_account_performance"("socialAccountId", "recordedAt");

-- CreateIndex
CREATE UNIQUE INDEX "social_media_contents_socialAccountId_platformMediaId_key" ON "social_media_contents"("socialAccountId", "platformMediaId");

-- CreateIndex
CREATE UNIQUE INDEX "social_sync_states_socialAccountId_target_key" ON "social_sync_states"("socialAccountId", "target");

-- CreateIndex
CREATE UNIQUE INDEX "campaigns_slug_key" ON "campaigns"("slug");

-- CreateIndex
CREATE INDEX "campaigns_brandProfileId_status_idx" ON "campaigns"("brandProfileId", "status");

-- CreateIndex
CREATE INDEX "campaigns_status_applicationDeadline_idx" ON "campaigns"("status", "applicationDeadline");

-- CreateIndex
CREATE INDEX "campaigns_status_createdAt_idx" ON "campaigns"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_products_campaignId_key" ON "campaign_products"("campaignId");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_requirements_campaignId_key" ON "campaign_requirements"("campaignId");

-- CreateIndex
CREATE INDEX "campaign_deliverables_campaignId_idx" ON "campaign_deliverables"("campaignId");

-- CreateIndex
CREATE INDEX "campaign_applications_campaignId_status_idx" ON "campaign_applications"("campaignId", "status");

-- CreateIndex
CREATE INDEX "campaign_applications_influencerProfileId_createdAt_idx" ON "campaign_applications"("influencerProfileId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_applications_campaignId_socialAccountId_key" ON "campaign_applications"("campaignId", "socialAccountId");

-- CreateIndex
CREATE INDEX "campaign_offers_campaignId_status_idx" ON "campaign_offers"("campaignId", "status");

-- CreateIndex
CREATE INDEX "campaign_offers_applicationId_idx" ON "campaign_offers"("applicationId");

-- CreateIndex
CREATE INDEX "campaign_offers_influencerProfileId_status_idx" ON "campaign_offers"("influencerProfileId", "status");

-- CreateIndex
CREATE INDEX "campaign_offers_responseDeadline_idx" ON "campaign_offers"("responseDeadline");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_participants_offerId_key" ON "campaign_participants"("offerId");

-- CreateIndex
CREATE INDEX "campaign_participants_campaignId_status_idx" ON "campaign_participants"("campaignId", "status");

-- CreateIndex
CREATE INDEX "campaign_participants_influencerProfileId_status_idx" ON "campaign_participants"("influencerProfileId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_participants_campaignId_influencerProfileId_key" ON "campaign_participants"("campaignId", "influencerProfileId");

-- CreateIndex
CREATE INDEX "participant_deliverables_participantId_status_idx" ON "participant_deliverables"("participantId", "status");

-- CreateIndex
CREATE INDEX "participant_deliverables_campaignId_status_idx" ON "participant_deliverables"("campaignId", "status");

-- CreateIndex
CREATE INDEX "participant_deliverables_dueDate_status_idx" ON "participant_deliverables"("dueDate", "status");

-- CreateIndex
CREATE INDEX "deliverable_revisions_deliverableId_version_idx" ON "deliverable_revisions"("deliverableId", "version");

-- CreateIndex
CREATE INDEX "campaign_payments_participantId_status_idx" ON "campaign_payments"("participantId", "status");

-- CreateIndex
CREATE INDEX "campaign_payments_campaignId_status_idx" ON "campaign_payments"("campaignId", "status");

-- CreateIndex
CREATE INDEX "reviews_influencerProfileId_rating_idx" ON "reviews"("influencerProfileId", "rating");

-- CreateIndex
CREATE INDEX "reviews_brandProfileId_idx" ON "reviews"("brandProfileId");

-- CreateIndex
CREATE INDEX "campaign_reviews_campaignId_reviewType_idx" ON "campaign_reviews"("campaignId", "reviewType");

-- CreateIndex
CREATE INDEX "campaign_reviews_revieweeInfluencerId_idx" ON "campaign_reviews"("revieweeInfluencerId");

-- CreateIndex
CREATE INDEX "campaign_reviews_revieweeBrandId_idx" ON "campaign_reviews"("revieweeBrandId");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_reviews_campaignId_reviewerUserId_reviewType_key" ON "campaign_reviews"("campaignId", "reviewerUserId", "reviewType");

-- CreateIndex
CREATE INDEX "review_ratings_reviewId_idx" ON "review_ratings"("reviewId");

-- CreateIndex
CREATE UNIQUE INDEX "review_ratings_reviewId_questionId_key" ON "review_ratings"("reviewId", "questionId");

-- CreateIndex
CREATE INDEX "influencer_brand_partners_influencerProfileId_relationshipT_idx" ON "influencer_brand_partners"("influencerProfileId", "relationshipTag");

-- CreateIndex
CREATE UNIQUE INDEX "influencer_brand_partners_influencerProfileId_brandProfileI_key" ON "influencer_brand_partners"("influencerProfileId", "brandProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "conversations_applicationId_key" ON "conversations"("applicationId");

-- CreateIndex
CREATE INDEX "conversations_lastMessageAt_idx" ON "conversations"("lastMessageAt");

-- CreateIndex
CREATE INDEX "conversations_campaignId_idx" ON "conversations"("campaignId");

-- CreateIndex
CREATE INDEX "conversation_participants_userId_idx" ON "conversation_participants"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "conversation_participants_conversationId_userId_key" ON "conversation_participants"("conversationId", "userId");

-- CreateIndex
CREATE INDEX "messages_conversationId_sequenceNumber_idx" ON "messages"("conversationId", "sequenceNumber");

-- CreateIndex
CREATE INDEX "messages_conversationId_createdAt_idx" ON "messages"("conversationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "messages_conversationId_senderId_clientMessageId_key" ON "messages"("conversationId", "senderId", "clientMessageId");

-- CreateIndex
CREATE INDEX "message_attachments_conversationId_idx" ON "message_attachments"("conversationId");

-- CreateIndex
CREATE INDEX "message_attachments_messageId_idx" ON "message_attachments"("messageId");

-- CreateIndex
CREATE INDEX "outbox_events_status_createdAt_idx" ON "outbox_events"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "zerify_payments_providerOrderId_key" ON "zerify_payments"("providerOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "zerify_payments_idempotencyKey_key" ON "zerify_payments"("idempotencyKey");

-- CreateIndex
CREATE INDEX "zerify_payments_userId_status_idx" ON "zerify_payments"("userId", "status");

-- CreateIndex
CREATE INDEX "zerify_payments_campaignId_status_idx" ON "zerify_payments"("campaignId", "status");

-- CreateIndex
CREATE INDEX "zerify_payments_providerOrderId_idx" ON "zerify_payments"("providerOrderId");

-- CreateIndex
CREATE INDEX "zerify_payments_status_createdAt_idx" ON "zerify_payments"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "zerify_refunds_idempotencyKey_key" ON "zerify_refunds"("idempotencyKey");

-- CreateIndex
CREATE INDEX "zerify_refunds_paymentId_status_idx" ON "zerify_refunds"("paymentId", "status");

-- CreateIndex
CREATE INDEX "financial_accounts_ownerType_ownerId_idx" ON "financial_accounts"("ownerType", "ownerId");

-- CreateIndex
CREATE INDEX "financial_accounts_accountType_idx" ON "financial_accounts"("accountType");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_transactions_idempotencyKey_key" ON "ledger_transactions"("idempotencyKey");

-- CreateIndex
CREATE INDEX "ledger_transactions_referenceType_referenceId_idx" ON "ledger_transactions"("referenceType", "referenceId");

-- CreateIndex
CREATE INDEX "ledger_entries_transactionId_idx" ON "ledger_entries"("transactionId");

-- CreateIndex
CREATE INDEX "ledger_entries_accountId_direction_idx" ON "ledger_entries"("accountId", "direction");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_finances_campaignId_key" ON "campaign_finances"("campaignId");

-- CreateIndex
CREATE UNIQUE INDEX "payout_beneficiaries_influencerProfileId_key" ON "payout_beneficiaries"("influencerProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "zerify_payouts_idempotencyKey_key" ON "zerify_payouts"("idempotencyKey");

-- CreateIndex
CREATE INDEX "zerify_payouts_influencerProfileId_status_idx" ON "zerify_payouts"("influencerProfileId", "status");

-- CreateIndex
CREATE INDEX "zerify_payouts_campaignId_status_idx" ON "zerify_payouts"("campaignId", "status");

-- CreateIndex
CREATE INDEX "zerify_payouts_status_createdAt_idx" ON "zerify_payouts"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "webhook_events_eventHash_key" ON "webhook_events"("eventHash");

-- CreateIndex
CREATE INDEX "webhook_events_processingStatus_receivedAt_idx" ON "webhook_events"("processingStatus", "receivedAt");

-- CreateIndex
CREATE INDEX "webhook_events_provider_eventType_idx" ON "webhook_events"("provider", "eventType");

-- CreateIndex
CREATE INDEX "disputes_paymentId_status_idx" ON "disputes"("paymentId", "status");

-- CreateIndex
CREATE INDEX "disputes_campaignId_status_idx" ON "disputes"("campaignId", "status");

-- CreateIndex
CREATE INDEX "disputes_status_createdAt_idx" ON "disputes"("status", "createdAt");

-- CreateIndex
CREATE INDEX "financial_audit_logs_entityType_entityId_idx" ON "financial_audit_logs"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "financial_audit_logs_action_createdAt_idx" ON "financial_audit_logs"("action", "createdAt");

-- AddForeignKey
ALTER TABLE "brand_products" ADD CONSTRAINT "brand_products_brandProfileId_fkey" FOREIGN KEY ("brandProfileId") REFERENCES "brand_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_creators" ADD CONSTRAINT "saved_creators_brandProfileId_fkey" FOREIGN KEY ("brandProfileId") REFERENCES "brand_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_creators" ADD CONSTRAINT "saved_creators_influencerId_fkey" FOREIGN KEY ("influencerId") REFERENCES "influencer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "influencer_past_deliverables" ADD CONSTRAINT "influencer_past_deliverables_influencerId_fkey" FOREIGN KEY ("influencerId") REFERENCES "influencer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "influencer_payment_details" ADD CONSTRAINT "influencer_payment_details_influencerId_fkey" FOREIGN KEY ("influencerId") REFERENCES "influencer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_accounts" ADD CONSTRAINT "social_accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_profile_metadata" ADD CONSTRAINT "social_profile_metadata_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "social_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_audience_genders" ADD CONSTRAINT "social_audience_genders_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "social_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_audience_age_groups" ADD CONSTRAINT "social_audience_age_groups_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "social_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_audience_countries" ADD CONSTRAINT "social_audience_countries_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "social_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_audience_cities" ADD CONSTRAINT "social_audience_cities_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "social_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_audience_locales" ADD CONSTRAINT "social_audience_locales_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "social_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_account_performance" ADD CONSTRAINT "social_account_performance_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "social_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_media_contents" ADD CONSTRAINT "social_media_contents_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "social_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_sync_states" ADD CONSTRAINT "social_sync_states_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "social_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_brandProfileId_fkey" FOREIGN KEY ("brandProfileId") REFERENCES "brand_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_products" ADD CONSTRAINT "campaign_products_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_requirements" ADD CONSTRAINT "campaign_requirements_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_deliverables" ADD CONSTRAINT "campaign_deliverables_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_applications" ADD CONSTRAINT "campaign_applications_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_applications" ADD CONSTRAINT "campaign_applications_influencerProfileId_fkey" FOREIGN KEY ("influencerProfileId") REFERENCES "influencer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_applications" ADD CONSTRAINT "campaign_applications_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "social_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_offers" ADD CONSTRAINT "campaign_offers_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "campaign_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_participants" ADD CONSTRAINT "campaign_participants_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_participants" ADD CONSTRAINT "campaign_participants_influencerProfileId_fkey" FOREIGN KEY ("influencerProfileId") REFERENCES "influencer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_participants" ADD CONSTRAINT "campaign_participants_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "campaign_offers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participant_deliverables" ADD CONSTRAINT "participant_deliverables_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "campaign_participants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deliverable_revisions" ADD CONSTRAINT "deliverable_revisions_deliverableId_fkey" FOREIGN KEY ("deliverableId") REFERENCES "participant_deliverables"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_payments" ADD CONSTRAINT "campaign_payments_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "campaign_participants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_influencerProfileId_fkey" FOREIGN KEY ("influencerProfileId") REFERENCES "influencer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_brandProfileId_fkey" FOREIGN KEY ("brandProfileId") REFERENCES "brand_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_reviews" ADD CONSTRAINT "campaign_reviews_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_reviews" ADD CONSTRAINT "campaign_reviews_reviewerUserId_fkey" FOREIGN KEY ("reviewerUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_reviews" ADD CONSTRAINT "campaign_reviews_reviewerBrandId_fkey" FOREIGN KEY ("reviewerBrandId") REFERENCES "brand_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_reviews" ADD CONSTRAINT "campaign_reviews_reviewerInfluencerId_fkey" FOREIGN KEY ("reviewerInfluencerId") REFERENCES "influencer_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_reviews" ADD CONSTRAINT "campaign_reviews_revieweeInfluencerId_fkey" FOREIGN KEY ("revieweeInfluencerId") REFERENCES "influencer_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_reviews" ADD CONSTRAINT "campaign_reviews_revieweeBrandId_fkey" FOREIGN KEY ("revieweeBrandId") REFERENCES "brand_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_ratings" ADD CONSTRAINT "review_ratings_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "campaign_reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_ratings" ADD CONSTRAINT "review_ratings_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "review_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "influencer_brand_partners" ADD CONSTRAINT "influencer_brand_partners_influencerProfileId_fkey" FOREIGN KEY ("influencerProfileId") REFERENCES "influencer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "influencer_brand_partners" ADD CONSTRAINT "influencer_brand_partners_brandProfileId_fkey" FOREIGN KEY ("brandProfileId") REFERENCES "brand_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "campaign_applications"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_participants" ADD CONSTRAINT "conversation_participants_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_participants" ADD CONSTRAINT "conversation_participants_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_attachments" ADD CONSTRAINT "message_attachments_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_attachments" ADD CONSTRAINT "message_attachments_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_attachments" ADD CONSTRAINT "message_attachments_uploaderId_fkey" FOREIGN KEY ("uploaderId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zerify_payments" ADD CONSTRAINT "zerify_payments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zerify_payments" ADD CONSTRAINT "zerify_payments_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zerify_refunds" ADD CONSTRAINT "zerify_refunds_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "zerify_payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_transactions" ADD CONSTRAINT "ledger_transactions_zerifyPaymentId_fkey" FOREIGN KEY ("zerifyPaymentId") REFERENCES "zerify_payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "ledger_transactions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "financial_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_finances" ADD CONSTRAINT "campaign_finances_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payout_beneficiaries" ADD CONSTRAINT "payout_beneficiaries_influencerProfileId_fkey" FOREIGN KEY ("influencerProfileId") REFERENCES "influencer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zerify_payouts" ADD CONSTRAINT "zerify_payouts_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zerify_payouts" ADD CONSTRAINT "zerify_payouts_beneficiaryId_fkey" FOREIGN KEY ("beneficiaryId") REFERENCES "payout_beneficiaries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disputes" ADD CONSTRAINT "disputes_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "zerify_payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
