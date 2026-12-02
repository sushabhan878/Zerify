# Missing creator identity falls back to the first stored account

Status: Resolved; verification recorded
Priority: P0

## Problem and evidence

InfluencerService, InfluencerRepository and NetworkService select the first influencer when a user ID or matching profile is missing; updates may then affect that account.

## Required behavior

Require a user identity for private operations and never replace a missing user profile with another user. Return a clear authentication/not-found error.

## Acceptance and verification

Add regression coverage for the boundary and preserve authorized user flows. Relevant checks, typechecks and builds pass.


## Implementation and verification result

influencer.service.spec.ts and profile-privacy.spec.ts verify missing identities never expose the first stored profile.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
