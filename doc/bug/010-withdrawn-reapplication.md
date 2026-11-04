# Reapplying after withdrawal violates uniqueness

Status: Resolved; verification recorded
Priority: P1
Discovered: 2026-11-04

## Problem and evidence

applyToCampaign permits an existing WITHDRAWN record but always inserts another row with the same campaignId/socialAccountId.

Affected source: `apps/backend/src/modules/campaign/application.service.ts`.

## Required behavior

Reactivate the withdrawn application atomically with a refreshed snapshot and cleared review/withdrawal metadata. Serialize duplicate checks under the campaign lock.

## Acceptance and verification

Tests cover successful reapplication and concurrent duplicate prevention; active applications still return ConflictException.

## Scope

Fix this root cause and affected callers. Preserve existing account/campaign data. Unit checks use isolated dependencies; external services are not contacted.


## Implementation and verification result

application-reapplication.spec.ts verifies row reuse, cleared withdrawal metadata and duplicate checks under the lock.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
