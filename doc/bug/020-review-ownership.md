# Reviews can target campaigns and brands the author does not own

Status: Resolved; verification recorded
Priority: P1

## Problem and evidence

Brand review submission checks role and target participation but omits campaign ownership. Creator reviews accept an arbitrary revieweeBrandId.

## Required behavior

Require the campaign owner for brand reviews and bind creator reviews to the campaign brand. Reject unrelated reviewee fields.

## Acceptance and verification

Regression tests deny unrelated brands and mismatched review targets before creating a review.


## Implementation and verification result

review-security.spec.ts denies unrelated campaign owners and review targets.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
