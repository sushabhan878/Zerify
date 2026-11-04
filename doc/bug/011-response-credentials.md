# API responses include stored passwords and social credentials

Status: Resolved; verification recorded
Priority: P0
Discovered: 2026-11-04

## Problem and evidence

Offer queries include influencer.user:true and socialAccount:true; application and profile queries also return social access/refresh tokens.

Affected source: `apps/backend/src/modules/campaign/campaign.repository.ts`.

## Required behavior

Add a response boundary that recursively strips stored passwords and social OAuth credentials while preserving issued authentication accessToken and rich domain data.

## Acceptance and verification

Response tests prove nested arrays/objects are sanitized and dates/bigints and login JWTs retain their intended serialization.

## Scope

Fix this root cause and affected callers. Preserve existing account/campaign data. Unit checks use isolated dependencies; external services are not contacted.


## Implementation and verification result

sensitive-fields.interceptor.spec.ts and api-security.spec.ts verify credential removal at the actual HTTP boundary while preserving login JWTs.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
