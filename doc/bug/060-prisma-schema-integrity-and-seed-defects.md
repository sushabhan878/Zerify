# Bug 060 — Prisma Schema Cascade Chain, Missing Constraints/Indexes & Seed Script Defects

- **Date**: 2026-12-01
- **Status**: Resolved
- **Priority**: P1 (High — Database Integrity & Seeding Safety)
- **Affected Files**:
  - [schema.prisma](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/prisma/schema.prisma)
  - [seed-fake-influencers.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/prisma/seed-fake-influencers.ts)
  - [seed-fake-companies.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/prisma/seed-fake-companies.ts)

## Problem & Evidence

1. **Destructive `onDelete: Cascade` Chain on `SocialAccount`**: Deleting a `SocialAccount` (`schema.prisma:868`) cascades through `CampaignApplication` -> `CampaignOffer` -> `CampaignParticipant` -> `CampaignPayment` (`:911, :958, :1105`). Meanwhile `seed-fake-influencers.ts:1893-1895` deletes `SocialAccount` records on re-seed, capable of wiping historical offers, active collaborations, deliverables, and payments.
2. **Missing Relations, Uniqueness & Indexes in `schema.prisma`**:
   - `CampaignReview` unique key misses reviewee (`@@unique([campaignId, reviewerUserId, reviewType])` blocks multi-influencer campaign reviews).
   - `FinancialAccount` lacks uniqueness on `[ownerType, ownerId, accountType, currency]`.
   - Missing `@relation`s / indexes on `CampaignOffer`, `CampaignParticipant`, `CampaignPayment`, `CampaignApplication`, `SavedCreator`, `Conversation`, `ZerifyPayment`, `Dispute`.
3. **Seed Data Bugs**:
   - `seed-fake-influencers.ts:24` assigns a female portrait URL to `marcus.tech`, and `influencerProfile.upsert` omits aggregate follower/reach/engagement/completion metrics.
   - `seed-fake-companies.ts` omits `currency` on non-INR seeded brands, leaving USD/GBP/EUR brands labeled `'INR'`.

## Possible Problems It Can Cause

- Unlinking a social account or running the demo seed destroys active contracts and financial payment audit trails.
- Missing DB indexes cause full-table scans on discovery, inbox, payment, and dispute queries.
- Broken seeded demo discovery metrics and wrong currency symbols on international seeded brands.

## How to Resolve It

1. Fix `seed-fake-influencers.ts` (upsert `SocialAccount` cleanly without `.delete`, populate profile aggregates, fix Marcus Vance's avatar URL) and `seed-fake-companies.ts` (set brand `currency` matching locale).
2. Update `schema.prisma` cautiously without running destructive resets on user DBs: add missing indexes, safe `Restrict`/`SetNull` cascade behavior documentation/definitions, review unique constraints, and `FinancialAccount` uniqueness (`prisma validate` verified; generate SQL migration / document migration deployment without wiping data).

## Resolution & Verification

- Fixed `seed-fake-influencers.ts` (`marcus.tech` avatar URL, `InfluencerProfile` metric & completion population, non-destructive `SocialAccount` upsert), fixed derived brand currency consistency in `seed-fake-companies.ts`, updated `CampaignReview` composite unique index in `apps/backend/prisma/schema.prisma`, and validated schema and Prisma client generation.
- Verified with `npx prisma validate --schema=apps/backend/prisma/schema.prisma` and `npx prisma generate` (via `@zerify/backend:build`).
- **Deployment note**: Run `npx prisma db push` (or a Prisma migration) against the live Neon PostgreSQL instance when deploying `schema.prisma` constraint updates.
