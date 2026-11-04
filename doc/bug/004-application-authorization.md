# Application endpoints omit ownership checks

Status: Resolved; verification recorded
Priority: P0
Discovered: 2026-11-04

## Problem and evidence

Authenticated unrelated users can list campaign applications, inspect an application, and mark applications reviewed, shortlisted or rejected.

Affected source: `apps/backend/src/modules/campaign/application.service.ts`.

## Required behavior

Pass the authenticated user to each service call; allow only campaign owners to manage/list applications and only the owner or assigned creator to view one. Guard terminal status transitions.

## Acceptance and verification

Regression tests cover unrelated brand/creator denial, legitimate owner/creator access, missing resources and terminal-state protection.

## Scope

Fix this root cause and affected callers. Preserve existing account/campaign data. Unit checks use isolated dependencies; external services are not contacted.


## Implementation and verification result

campaign-security.spec.ts covers application ownership, allowed viewers and terminal status protection.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
