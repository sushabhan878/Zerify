# Bug 059 — Campaign Discovery Query Overwrite, Offer Counter-Rate Loss, Deliverable & Participant Defects

- **Date**: 2026-12-01
- **Status**: Resolved
- **Priority**: P0 (Critical Core Marketplace Logic)
- **Affected Files**:
  - [discovery.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/campaign/discovery.service.ts)
  - [discover-campaigns-query.dto.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/campaign/dto/discover-campaigns-query.dto.ts)
  - [campaign.controller.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/campaign/campaign.controller.ts)
  - [application.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/campaign/application.service.ts)
  - [create-application.dto.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/campaign/dto/create-application.dto.ts)
  - [offer.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/campaign/offer.service.ts)
  - [create-offer.dto.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/campaign/dto/create-offer.dto.ts)
  - [invite-creator.dto.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/campaign/dto/invite-creator.dto.ts)
  - [deliverable-workflow.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/campaign/deliverable-workflow.service.ts)
  - [deliverable-rules.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/campaign/deliverable-rules.ts)
  - [campaign.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/campaign/campaign.service.ts)
  - [participant.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/campaign/participant.service.ts)
  - [campaign.repository.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/campaign/campaign.repository.ts)

## Problem & Evidence

1. **Discovery `OR` Key Overwrite, Unbounded Limit & Broken Eligibility**:
   - `DiscoveryService.discoverCampaigns` assigned `where.OR` for `query.search` then overwrote `where.OR` with `query.category`, silently discarding search terms whenever a category was selected.
   - `page` could be negative, `limit` was unbounded, `@Type(() => Boolean)` coerced `"false"` to `true`, `minBudget`/`maxBudget` ignored `0`, and `evaluateEligibility` read nonexistent `campaign.categories` while returning `'ELIGIBLE'` (score `85`) for users with zero profile/connected social accounts and counting disconnected `SocialAccount` rows.
   - `campaign.controller.ts` duplicated `discovery.controller.ts` `@Get('discover')`.
2. **Brand Counter-Offer Rate Dropped on Acceptance**:
   - `OfferService.counterOffer` saved a brand counter rate into `termsSnapshot.counterRate` without updating `offer.compensationAmount`; `acceptOffer` only checked `termsSnapshot.counterRate` for creator counter-offers (`counterBy === 'INFLUENCER'`), causing brand counter acceptance to settle at the stale original rate!
   - `counterOffer` lacked turn (`counterBy`) & expiry checks; `cancelCounterOffer` didn't verify `counterBy === 'INFLUENCER'`; `sendOffer` lacked transactional lock against concurrent pending offers; `declineOffer`/`cancelOffer` didn't block `DELETED` campaigns; `inviteCreator` fabricated placeholder `SocialAccount` (`placeholder_token`, `user_<id>`) bypassing `maxParticipants` check and overwriting `reviewNotes`.
3. **Application, Deliverable & Participant Bugs**:
   - `CreateApplicationDto.socialAccountId` was required with `@IsUUID()`, breaking optional pitch flows; `applyToCampaign` lacked `CONNECTED` social status filtering.
   - `DeliverableWorkflowService` allowed re-reviewing `APPROVED`/`PUBLISHED` items incorrectly and left stale revision status; `deliverable-rules.ts` mapped any `ftyp` magic box (including HEIC/AVIF) to `video/mp4` and lacked `THREADS` URL domain normalization.
   - `ParticipantService.completeParticipant` ran outside `$transaction` without locking (double-counting `totalDeals`), and `cancelParticipant` allowed cancelling `PARTICIPANT_COMPLETED` creators; `CampaignService` missed `DELETED` / status guards and `DeliverableEvent` logs on `startCampaign`.
   - Money DTOs lacked `@Min(0)` validation.

## Possible Problems It Can Cause

- Influencers accepting a brand's counter-offer get paid/bound at the wrong contract amount.
- Disconnected or unverified accounts pass campaign eligibility and applications.
- HEIC/AVIF images misclassified as `video/mp4`; Threads deliverables rejected.
- Completed creator collaborations cancelled after work finished or double-counted in deal stats.

## How to Resolve It

1. Combine discovery `search` and `category` with `AND`, bound `page >= 1` and `limit <= 50`, fix boolean `Transform` parsing, fix `evaluateEligibility` (`objective`/`industry`, `CONNECTED` accounts, `NOT_ELIGIBLE` when no profile/connected socials), and implement remaining query filters safely.
2. In `OfferService`: update `offer.compensationAmount`/`compensationCurrency` on `counterOffer` (and check `snapshot.isCounterOffer` in `acceptOffer`), enforce turn & deadline rules, block `DELETED` campaigns consistently, validate `maxParticipants` in `inviteCreator` without creating fake `placeholder_token` social accounts (`isDirectInvite` / nullable handling cleanly), and guard `CreateApplicationDto` optional `socialAccountId`.
3. Tighten `DeliverableWorkflowService` transitions, fix `ftyp` brand parsing (distinguish MP4/MOV vs HEIC/AVIF) + add `THREADS` URL normalization, wrap `ParticipantService` & `CampaignService` state changes in transactions with proper completion/cancel guards, and add `@Min(0)` on money DTOs.

## Resolution & Verification

- Fixed `DiscoveryService` `OR:` filter overwrites with `AND` composition, clamped `page >= 1` and `limit <= 50`, fixed `@Transform` boolean parsing in `DiscoverCampaignsQueryDto`, evaluated connected social eligibility as `NOT_ELIGIBLE` when absent, removed duplicate `/campaigns/discover` route from `CampaignController`, updated `OfferService.counterOffer` (brand rate `compensationAmount` persistence, deadline check, `DELETED` campaign checks in `declineOffer`/`cancelCounterOffer`/`cancelOffer`), enforced `maxParticipants` and removed synthetic `placeholder_token` social account creation in `inviteCreator`, blocked cancelling `PARTICIPANT_COMPLETED` collaborations in `ParticipantService`, fixed ISO `ftyp` media brand inspection and `THREADS` support in `deliverable-rules.ts` / `deliverable-workflow.service.ts`, and aligned DTO constraints (`CreateApplicationDto`, `CreateOfferDto`, `InviteCreatorDto`, `CreateCampaignDto`).
- Verified in `apps/backend/test/campaign-review-influencer-audit.spec.ts` and `src/modules/campaign/*.spec.ts`.
