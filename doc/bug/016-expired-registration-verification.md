# Registration accepts expired verified email records

Status: Resolved; verification recorded
Priority: P1
Discovered: 2026-11-04

## Problem and evidence

registerBrand and registerInfluencer check isVerified but never check verification expiration.

Affected source: `apps/backend/src/modules/auth/auth.service.ts`.

## Required behavior

Require an unexpired verified record for registration; expired verification must be repeated.

## Acceptance and verification

Both registration paths reject expired verification records and permit current verified records.

## Scope

Fix this root cause and affected callers. Preserve existing account/campaign data. Unit checks use isolated dependencies; external services are not contacted.


## Implementation and verification result

auth-security.spec.ts rejects expired verified records for both registration roles.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
