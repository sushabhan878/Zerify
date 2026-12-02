# Bug 054 — Auth OTP Brute-Force, OAuth Token in URL Query, Fake Registration Social Account & `P2002` Handling

- **Date**: 2026-12-01
- **Status**: Resolved
- **Priority**: P0 (Critical Auth & Identity Integrity)
- **Affected Files**:
  - [auth.controller.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/auth/auth.controller.ts)
  - [auth.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/auth/auth.service.ts)
  - [register-influencer.dto.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/auth/dto/register-influencer.dto.ts)
  - [RegisterModal.tsx](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/frontend/src/components/auth/RegisterModal.tsx)

## Problem & Evidence

1. **Fake Verified `SocialAccount` on Signup**: `AuthService.registerInfluencer` created a `SocialAccount` row with `status: SocialAccountStatus.CONNECTED` and `accessToken: 'initial_registration_token'` from unverified signup handle/follower inputs, impersonating a verified OAuth social connection.
2. **Google OAuth GET Callback Leaks JWT in URL & Unverified `state`**: `/auth/google/callback` redirected with `?token=<JWT>` in query string (recorded in browser history, Referer headers, and server access logs) and trusted unsigned `state` JSON without HMAC verification.
3. **Email OTP Brute-Force & `devCode` Exposure**: Email OTP verification did not track/cap failed attempts per email before expiring the code, compared OTP without `timingSafeEqual`, and returned `devCode` whenever `NODE_ENV !== 'production'` (rather than requiring an explicit dev/local flag or test opt-in).
4. **Google Token Expiry Bypass, Race & DTO Gaps**: `verifyGoogleToken` checked `if (info.expiry_date && Number(info.expiry_date) <= Date.now())` — missing `expiry_date` silently skipped expiration checks if unhandled elsewhere, concurrent registrations raised unhandled Prisma `P2002` `500` errors instead of `409 Conflict`, and `RegisterInfluencerDto` omitted strict validation for `dob` / `minPricePerReel >= 0`. Additionally, frontend `RegisterModal.tsx` stored `verificationToken` but omitted sending it during `/auth/register`.

## Possible Problems It Can Cause

- Unverified creators appear as OAuth-connected with spoofed follower counts across discovery & campaign eligibility.
- Account takeover via CSRF on Google OAuth callback or stolen JWT tokens leaked through URL query strings.
- 6-digit OTP enumeration or accidental OTP disclosure on misconfigured staging environments.
- Unhandled 500 crashes under concurrent account signup.

## How to Resolve It

1. Stop creating fake `CONNECTED` `SocialAccount` rows inside `registerInfluencer`; require genuine OAuth connections (while keeping profile handle/metadata safely on `InfluencerProfile` if provided).
2. Sign Google OAuth `state` with HMAC-SHA256 (`generateOAuthState`/`verifyOAuthState`), avoid leaking raw JWTs in redirect URLs (issue short-lived single-use exchange code or `HttpOnly` cookie / fragment handoff compatible with frontend login flow), and verify Google token expiry fail-closed.
3. Enforce bounded per-email failed OTP attempt tracking (invalidating code after 5 failed attempts) using `timingSafeEqual`, disable `devCode` unless explicitly in safe local/test mode, catch `P2002` in signup returning `409 ConflictException`, tighten `RegisterInfluencerDto`, and forward `verificationToken` cleanly from `RegisterModal.tsx`.

## Resolution & Verification

- Removed fake `CONNECTED` `SocialAccount` (`initial_registration_token`) creation from `AuthRepository.createInfluencerUser`, added `@IsDateString()` and `@Min(0)` validation on `RegisterInfluencerDto`, added OTP verification failure lockout (5 attempts) and `timingSafeEqual` comparison plus `P2002 -> ConflictException` and `EXPOSE_DEV_OTP` gating in `AuthService`, failed closed on missing Google token `expiry_date`, added HMAC-SHA256 signed OAuth `state`, and delivered Google OAuth sessions via `HttpOnly` `zerify_token` cookie instead of URL query string.
- Verified in `apps/backend/test/auth-billing-services-audit.spec.ts`, `src/modules/auth/auth.service.spec.ts`, and `src/modules/auth/auth-security.spec.ts`.
