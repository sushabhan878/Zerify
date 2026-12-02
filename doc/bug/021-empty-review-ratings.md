# Empty review ratings create a zero-star review

Status: Resolved; verification recorded
Priority: P2

## Problem and evidence

SubmitReviewDto accepts an empty ratings array and the service records overallRating 0.

## Required behavior

Require at least one valid question rating and reject duplicate question IDs.

## Acceptance and verification

DTO and service tests reject empty/duplicate ratings and permit a nonempty valid set.


## Implementation and verification result

review-security.spec.ts rejects missing and duplicated ratings; DTO also requires a nonempty array.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
