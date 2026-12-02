# Login fails for email case and surrounding whitespace

Status: Resolved; verification recorded
Priority: P2
Discovered: 2026-11-04

## Problem and evidence

Registration normalizes email but validateCredentials uses dto.email verbatim.

Affected source: `apps/backend/src/modules/auth/auth.service.ts`.

## Required behavior

Normalize email identically during login and permit valid surrounding whitespace through DTO transformation.

## Acceptance and verification

A mixed-case/space-padded login looks up the normalized email; invalid credentials still fail.

## Scope

Fix this root cause and affected callers. Preserve existing account/campaign data. Unit checks use isolated dependencies; external services are not contacted.


## Implementation and verification result

auth-security.spec.ts validates and authenticates a mixed-case, whitespace-padded email.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
