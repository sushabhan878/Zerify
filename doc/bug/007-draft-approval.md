# Approving a draft incorrectly makes it final

Status: Resolved; verification recorded
Priority: P1
Discovered: 2026-11-04

## Problem and evidence

Brand approval forces isFinal=true and sends a draft to publication or completion.

Affected source: `apps/backend/src/modules/campaign/deliverable-workflow.service.ts`.

## Required behavior

Keep the immutable submission intent; draft approval returns the deliverable to IN_PROGRESS and requires a subsequent final submission.

## Acceptance and verification

Draft approval cannot complete an assignment or unlock publication. Final approval still advances correctly.

## Scope

Fix this root cause and affected callers. Preserve existing account/campaign data. Unit checks use isolated dependencies; external services are not contacted.


## Implementation and verification result

deliverable-workflow.service.spec.ts verifies draft approval returns to creation and final approval advances correctly.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
