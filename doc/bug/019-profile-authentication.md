# Profile controllers accept forged or missing authentication

Status: Resolved; verification recorded
Priority: P0

## Problem and evidence

BrandController falls back to jwt.decode after signature verification fails. InfluencerController has no guard and passes undefined identities into service methods that can select the first stored creator. Currency preference endpoints also manually parse tokens. Profile auto-creation permits the wrong account role to acquire another role's profile.

## Required behavior

Apply JWT and role guards to private brand/creator endpoints. Derive identity only from the guard's authenticated user. Keep discovery public. Protect currency preferences with JWT authentication. Never decode an unverified bearer token as identity.

## Acceptance and verification

Controller/guard tests and source checks verify private endpoints cannot run anonymously or with unsigned tokens, cross-role profile writes are forbidden, and public discovery is retained.

## Implementation and verification result

profile-auth.spec.ts and api-security.spec.ts verify authentication metadata and actual HTTP role/session enforcement.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
