# Bug 053 — Social OAuth/Sync IDOR, Unauthenticated WS Token Leak, `mock_` Bypasses & Missing Webhook Signature

- **Date**: 2026-12-01
- **Status**: Resolved
- **Priority**: P0 (Critical Auth, Token Leak & Account Takeover)
- **Affected Files**:
  - [social.controller.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/social/social.controller.ts)
  - [social.gateway.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/social/social.gateway.ts)
  - [social.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/social/social.service.ts)
  - [crypto.util.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/social/utils/crypto.util.ts)
  - [linkedin.provider.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/social/providers/linkedin/linkedin.provider.ts)
  - [youtube.provider.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/social/providers/youtube/youtube.provider.ts)
  - [twitter.provider.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/social/providers/twitter/twitter.provider.ts)
  - [tiktok.provider.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/social/providers/tiktok/tiktok.provider.ts)

## Problem & Evidence

1. **`[SOC-01]` Optional Auth & Arbitrary `userId` IDOR**: `SocialController` used `OptionalJwtAuthGuard` with fallback to `queryUserId`, `body.userId`, or `'default-user-id'`, and lacked ownership checks on `:id` sync, analytics, and disconnect routes. Any unauthenticated or malicious caller could view, sync, or disconnect another user's social accounts.
2. **`[SOC-02]` Unauthenticated WebSocket & Global Token Leak**: `SocialGateway` lacked JWT verification on socket connections (`cors: '*'`) and emitted raw `SocialAccount` objects (including encrypted `accessToken`/`refreshToken` fields) globally to ALL connected sockets via `global_stats_updated`.
3. **`[SOC-03]` & `[SOC-04]` `mock_` OAuth/Data Bypass & LinkedIn OIDC Fail-Open**: LinkedIn, YouTube, Twitter/X, and TikTok providers accepted `mock_` code/token prefixes to synthesize fake verified profiles, and LinkedIn ID token verification fell back to trusting unverified JWT claims when JWKS fetching failed or without verifying `iss`/`aud`.
4. **`[SOC-05]` Unauthenticated Meta Webhook & Non-Constant-Time Verify**: `POST /social/webhook` did not verify Meta `X-Hub-Signature-256` over raw request bytes, and `GET /social/webhook` compared verify tokens via `===` instead of `crypto.timingSafeEqual`.
5. **`[SOC-06]` Cross-User Takeover, Replayable State, Disconnect Leaks & UI Cache Desync**:
   - Connecting Meta/IG/YT/FB Pages did not block claiming a platform account already owned by another active Zerify user (`findByPlatformAndPlatformUserId`).
   - Stateless OAuth `state` tokens lacked single-use/nonce replay mitigation, GCM decryption skipped explicit `authTagLength` validation, hardcoded ngrok fallback URLs existed, `paging.next` URLs weren't domain-validated (SSRF risk), and `disconnectAccount` retained encrypted tokens and left stale `InfluencerProfile` totals.
   - `selectFacebookPages` neither deactivated unchecked pages nor invalidated read cache (`profiles`, `directory`, `campaigns`).

## Possible Problems It Can Cause

- Complete unauthorized enumeration, syncing, and disconnection of creators' social accounts.
- Broadcast leak of encrypted OAuth tokens and account analytics to anonymous WebSocket clients.
- Forged social metrics/verification via `mock_` codes or forged LinkedIn JWTs; forged Meta webhook payloads.
- Cross-account hijacking of verified Instagram/YouTube/Facebook channels and stale follower counts after disconnect.

## How to Resolve It

1. Require `JwtAuthGuard` on all private `SocialController` routes (ignoring `queryUserId`/`body.userId` when authenticated user differs or deriving `userId` exclusively from `req.user.id`), and verify `account.userId === req.user.id` on `:id` routes.
2. Authenticate `SocialGateway` connections via JWT in handshake, join user-scoped rooms (`user:${userId}`), and emit strictly sanitized stats DTOs (never raw `SocialAccount` rows or global broadcasts containing private account details).
3. Remove `mock_` bypasses in YouTube, LinkedIn, Twitter/X, and TikTok providers; fail-closed LinkedIn OIDC verification (`iss`, `aud`, signature via JWKS).
4. Enforce `X-Hub-Signature-256` HMAC verification over `req.rawBody` on `POST /social/webhook` and `timingSafeEqual` + `text/plain` response on `GET /social/webhook`.
5. Enforce cross-user collision checks (`findByPlatformAndPlatformUserId`), `authTagLength: 16`, SSRF allowlist on Graph `paging.next`, full token scrubbing + profile metric recalculation on `disconnectAccount`, unchecked page deactivation & cache invalidation in `selectFacebookPages`, and strip hardcoded ngrok defaults.

## Resolution & Verification

- Registered `JwtModule` in `SocialModule` and enforced JWT verification and `user:${userId}` room isolation in `SocialGateway` (removing token-bearing emissions and global broadcasts), enforced `authTagLength: 16` in `crypto.util.ts`, removed `mock_` OAuth token fallbacks and required LinkedIn OIDC JWKS/issuer/audience verification, replaced `OptionalJwtAuthGuard` with `JwtAuthGuard` and stripped client-controlled `userId`/`default-user-id` fallbacks in `SocialController`, added cross-user channel/IG ownership collision checks and token scrubbing on disconnect, validated Meta webhook `timingSafeEqual` verify token and `X-Hub-Signature-256` HMAC signatures, and removed hardcoded ngrok defaults.
- Verified in `apps/backend/test/messaging-social-security-audit.spec.ts` and `src/modules/social/social.service.spec.ts`.
