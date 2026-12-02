# Bug 055 — Influencer & Brand Profile Validation, Mass Assignment & Data Privacy Gaps

- **Date**: 2026-12-01
- **Status**: Resolved
- **Priority**: P1 (High — Security & Data Integrity)
- **Affected Files**:
  - [influencer.controller.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/influencer/influencer.controller.ts)
  - [influencer.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/influencer/influencer.service.ts)
  - [update-profile.dto.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/influencer/dto/update-profile.dto.ts)
  - [network.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/influencer/network.service.ts)

## Problem & Evidence

1. **Untyped & Mass-Assignable Profile DTO**: `UpdateInfluencerProfileDto` only used `@IsOptional()` on all 22 properties without type validators (`@IsString`, `@IsNumber`, `@IsBoolean`, `@Min`, etc.) and allowed directly overwriting computed/privileged metrics (`totalFollowers`, `totalReach`, `avgEngagementRate`, `completionPercentage`, `isOnboardingCompleted`).
2. **Untyped `@Body() body: any` Endpoints**: `PUT /influencer/social-accounts`, `PUT /influencer/portfolio`, and `PUT /influencer/payment-details` accepted raw `@Body() body: any`, bypassing `ValidationPipe` completely and enabling metric spoofing (`followers`, `engagementRate`) or arbitrary mass assignment.
3. **Unpaginated Discovery, PII Leak & Fabricated Analytics**: Discovery and network endpoints lacked bounded pagination (`limit`), could return raw database/contact fields or synthetic estimated analytics multipliers when real social metrics were unavailable.

## Possible Problems It Can Cause

- Any influencer can manually set `totalFollowers: 10000000` and `avgEngagementRate: 99` to game discovery rankings and campaign eligibility.
- Type confusion or malformed DB payloads (`NaN` / objects stored in scalar fields) bypassing global `ValidationPipe`.
- Performance degradation from unbounded full-table discovery responses.

## How to Resolve It

1. Add strict `class-validator` decorators to `UpdateInfluencerProfileDto`, ignore/disallow client-side overrides of server-derived social metrics (`totalFollowers`, `totalReach`, `avgEngagementRate`), and replace `@Body() body: any` on social-accounts/portfolio/payment-details routes with validated DTOs.
2. Recompute aggregate `totalFollowers`, `totalReach`, `avgEngagementRate` purely from verified connected `SocialAccount` rows rather than trusting arbitrary body values, cap pagination limits, and ensure sensitive fields (`email`, payment account numbers, PAN) never leak in public/discovery responses.

## Resolution & Verification

- Added `class-validator` rules and `@Min(0)` constraints on `UpdateInfluencerProfileDto`, added `UpdatePaymentDetailsDto` and array validation on `/influencer/social-accounts`, `/portfolio`, and `/payment-details` in `InfluencerController`, stripped spoofable metrics (`totalFollowers`, `totalReach`, `avgEngagementRate`, `completionPercentage`, `isOnboardingCompleted`) inside `InfluencerService.updateProfile`, and bounded `InfluencerRepository.findAllForDiscovery` (`take: 200`, `CONNECTED` filter, and strict token scrubbing).
- Verified in `apps/backend/test/campaign-review-influencer-audit.spec.ts`, `src/modules/influencer/influencer.service.spec.ts`, and `src/modules/influencer/profile-privacy.spec.ts`.
