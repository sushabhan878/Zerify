# Google login accepts unverified caller identity

Status: Resolved; verification recorded
Priority: P0
Discovered: 2026-11-04

## Problem and evidence

POST /auth/google with only an existing user email can reach JWT issuance; failed token verification also falls back to request fields.

Affected source: `apps/backend/src/modules/auth/auth.service.ts`.

## Required behavior

Require a successfully verified Google identity, verified email, and an ID token audience matching the configured client. Reject missing, failed, or mismatched credentials before any user lookup.

## Acceptance and verification

Unit tests must reject email-only login, forged/expired credentials, wrong audiences and unverified email, and preserve valid token/code flows.

## Scope

Fix this root cause and affected callers. Preserve existing account/campaign data. Unit checks use isolated dependencies; external services are not contacted.


## Implementation and verification result

auth-security.spec.ts and api-security.spec.ts cover verified ID/access-token/code flows and reject unverified caller identity.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
