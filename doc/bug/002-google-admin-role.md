# Public Google signup permits ADMIN role

Status: Resolved; verification recorded
Priority: P0
Discovered: 2026-11-04

## Problem and evidence

GoogleAuthDto accepts every UserRole, including ADMIN, and googleAuth creates the requested role.

Affected source: `apps/backend/src/modules/auth/dto/google-auth.dto.ts`.

## Required behavior

Allow only BRAND and INFLUENCER for public registration; independently enforce this in the service.

## Acceptance and verification

DTO and service regression tests reject ADMIN even with an otherwise valid Google identity.

## Scope

Fix this root cause and affected callers. Preserve existing account/campaign data. Unit checks use isolated dependencies; external services are not contacted.


## Implementation and verification result

auth-security.spec.ts and api-security.spec.ts reject ADMIN through DTO validation and service checks.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
