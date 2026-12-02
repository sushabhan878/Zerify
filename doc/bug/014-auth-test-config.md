# Auth test module lacks ConfigService

Status: Resolved; verification recorded
Priority: P2
Discovered: 2026-11-04

## Problem and evidence

All eight auth tests fail during dependency resolution because AuthService now requires ConfigService.

Affected source: `apps/backend/src/modules/auth/auth.service.spec.ts`.

## Required behavior

Provide an isolated mock ConfigService and extend the suite with meaningful auth regressions.

## Acceptance and verification

Auth tests compile with no real database/mail/network calls and pass.

## Scope

Fix this root cause and affected callers. Preserve existing account/campaign data. Unit checks use isolated dependencies; external services are not contacted.


## Implementation and verification result

auth.service.spec.ts now resolves ConfigService with an isolated mock and all auth tests pass.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
