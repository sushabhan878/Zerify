# Final submissions skip brand approval

Status: Resolved; verification recorded
Priority: P1
Discovered: 2026-11-04

## Problem and evidence

A creator submitting final work sets READY_TO_PUBLISH and reviewStatus APPROVED before brand review. Existing workflow tests fail.

Affected source: `apps/backend/src/modules/campaign/deliverable-workflow.service.ts`.

## Required behavior

Every submitted version starts SUBMITTED with PENDING review. Only explicit brand approval can advance final work.

## Acceptance and verification

Existing end-to-end workflow unit tests pass and no publication is permitted immediately after creator submission.

## Scope

Fix this root cause and affected callers. Preserve existing account/campaign data. Unit checks use isolated dependencies; external services are not contacted.


## Implementation and verification result

deliverable-workflow.service.spec.ts covers submission, revision, approval, publication and verification in order.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
