# JWT validation accepts known fallback secrets

Status: Resolved; verification recorded
Priority: P0
Discovered: 2026-11-04

## Problem and evidence

The JWT strategy tries two public hardcoded secrets even when JWT_SECRET is configured, and ignores expiry outside production.

Affected source: `apps/backend/src/modules/auth/strategies/jwt.strategy.ts`.

## Required behavior

Use only the configured signing secret, fail startup if absent, enforce expiration, and reject verification-only payloads lacking a user subject.

## Acceptance and verification

JWT tests reject tokens signed with legacy secrets, expired tokens, and email-verification tokens. Configured access tokens remain valid.

## Scope

Fix this root cause and affected callers. Preserve existing account/campaign data. Unit checks use isolated dependencies; external services are not contacted.


## Implementation and verification result

auth-security.spec.ts and api-security.spec.ts reject legacy signing keys, expired JWTs and verification-only payloads; a configured access JWT succeeds.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
