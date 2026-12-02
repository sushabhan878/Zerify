# Bug 058 — Campaign Review Public Email Leak, Multi-Influencer Constraint & Cancelled Participant Review

- **Date**: 2026-12-01
- **Status**: Resolved
- **Priority**: P1 (High — Privacy & Feature Correctness)
- **Affected Files**:
  - [review.controller.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/review/review.controller.ts)
  - [review.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/review/review.service.ts)
  - [schema.prisma](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/prisma/schema.prisma)

## Problem & Evidence

1. **`[REV-01]` Public Email Disclosure**: `ReviewService.getCampaignReviews` included `reviewerUser: { select: { id: true, name: true, email: true } }` and returned reviewer email addresses on an unauthenticated/public GET endpoint (`GET /reviews/campaign/:campaignId`).
2. **`[REV-02]` Multi-Influencer Review Blocked by Unique Key**: `CampaignReview` declared `@@unique([campaignId, reviewerUserId, reviewType])` (`schema.prisma:1223`), omitting `revieweeInfluencerId` / `revieweeBrandId`. On any campaign with multiple collaborating influencers, the brand could submit only **one** `BRAND_TO_INFLUENCER` review and was blocked from reviewing remaining creators (or suffered unhandled `P2002` errors under concurrency).
3. **Cancelled Participant Review Allowed**: Review eligibility did not exclude `PARTICIPANT_CANCELLED` collaborations, permitting reviews for cancelled/never-executed deals.

## Possible Problems It Can Cause

- Personal email harvesting via public campaign review routes.
- Brands cannot rate 2nd+ creators in multi-creator campaigns, breaking reputation tracking and modal UX.
- Unhandled `P2002` 500 crashes when submitting reviews concurrently.

## How to Resolve It

1. Remove `email` from `reviewerUser` selections in `ReviewService` (`getCampaignReviews` and related queries) so only public identifiers (`id`, `name`) are returned.
2. Exclude `PARTICIPANT_CANCELLED` collaborations when verifying review eligibility, check duplicate reviews scoped by `(campaignId, reviewerUserId, reviewType, revieweeInfluencerId / revieweeBrandId)` instead of only `[campaignId, reviewerUserId, reviewType]`, catch `P2002` as `ConflictException`, and update `schema.prisma` constraint/indexes cleanly (note: database constraint migration noted for Neon deployment synchronization).

## Resolution & Verification

- Removed `email: true` from `ReviewService.getCampaignReviews`, excluded `PARTICIPANT_CANCELLED` collaborations from review eligibility, scoped duplicate review lookups (`findFirst`) per reviewee (`revieweeInfluencerId` / `revieweeBrandId`), mapped `P2002` creates to `ConflictException`, and updated `CampaignReview` `@@unique([campaignId, reviewerUserId, reviewType, revieweeInfluencerId, revieweeBrandId])` in `schema.prisma`.
- Verified with `npx prisma validate`, `apps/backend/test/campaign-review-influencer-audit.spec.ts`, and `src/modules/review/review-security.spec.ts`.
- **Deployment note**: Run `npx prisma db push` (or a Prisma migration) against the live Neon PostgreSQL instance when deploying so the updated unique constraint on `campaign_reviews` is applied in the database.
