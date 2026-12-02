# Social sync interval survives application shutdown

Status: Resolved; verification recorded
Priority: P2
Discovered: 2026-11-04

## Problem and evidence

onModuleInit starts an untracked interval with no onModuleDestroy cleanup, keeping test/dev processes alive and duplicating sync on lifecycle recreation.

Affected source: `apps/backend/src/modules/social/social.service.ts`.

## Required behavior

Store the timer handle, guard repeat initialization, and clear it on module destruction. Ensure synthetic seed accounts do not attempt real social synchronization.

## Acceptance and verification

Fake-timer tests prove one timer is created, shutdown clears it, and demo accounts are skipped.

## Scope

Fix this root cause and affected callers. Preserve existing account/campaign data. Unit checks use isolated dependencies; external services are not contacted.


## Implementation and verification result

social.service.spec.ts verifies single timer initialization, shutdown cleanup and skipped demo synchronization.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
