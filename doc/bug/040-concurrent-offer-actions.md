# Concurrent offer actions can overwrite an accepted collaboration

Status: Resolved; verification recorded
Priority: P1

## Problem and evidence

Decline, cancellation and counter-offer actions read a pending status and then write the offer and application separately. Acceptance can commit between those steps, leaving an accepted participant paired with a declined or under-review application. Acceptance can also use compensation read before a concurrent counter offer changed it.

## Required behavior

Serialize pending-offer changes with campaign acceptance, recheck the offer revision after locking and update offer/application atomically. Reject stale acceptance terms and never regress an accepted offer. Use the same campaign-then-application lock order for application actions.

## Acceptance and verification

Regression tests prove stale counter/decline/cancel requests cannot write after acceptance and stale compensation is rejected before creating a participant. Valid actions retain their existing responses.

## Implementation and verification result

offer-concurrency.spec.ts and offer-acceptance.spec.ts reject stale responses/terms and test atomic counter-offer writes.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
