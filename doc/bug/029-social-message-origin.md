# Social connection callbacks accept messages from arbitrary origins

Status: Resolved; verification recorded
Priority: P2

## Problem and evidence

SingleSocialAccountsCard processes every window message without checking event.origin.

## Required behavior

Only process window messages from the application origin; preserve same-origin BroadcastChannel and storage callbacks.

## Acceptance and verification

Add regression coverage for the boundary and preserve authorized user flows. Relevant checks, typechecks and builds pass.


## Implementation and verification result

The implementation is included in this audit. Full workspace lint, production builds and type checks validate the affected source. See [verification evidence](README.md#verification).

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
