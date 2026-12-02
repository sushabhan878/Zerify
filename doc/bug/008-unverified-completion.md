# Unverified published work completes collaborations

Status: Resolved; verification recorded
Priority: P1
Discovered: 2026-11-04

## Problem and evidence

isDeliverableComplete treats PUBLISHED as complete, triggering collaboration completion and finance eligibility before verification.

Affected source: `apps/backend/src/modules/campaign/deliverable-rules.ts`.

## Required behavior

Require VERIFIED for published work, or APPROVED when publication is explicitly not required. Apply the same rule to frontend progress.

## Acceptance and verification

Workflow and completion-rule tests prove PUBLISHED is incomplete and verification is required before release eligibility.

## Scope

Fix this root cause and affected callers. Preserve existing account/campaign data. Unit checks use isolated dependencies; external services are not contacted.


## Implementation and verification result

deliverable-rules.spec.ts and deliverable-workflow.service.spec.ts prove publication alone cannot complete a collaboration; frontend uses the same completion rule.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
