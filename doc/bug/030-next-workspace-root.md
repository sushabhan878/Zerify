# Next builds infer a lockfile outside this repository as the workspace root

Status: Resolved; verification recorded
Priority: P2

## Problem and evidence

Next 15 reports C:/Users/susha/package-lock.json as the tracing root because multiple lockfiles exist above the project.

## Required behavior

Set outputFileTracingRoot to the monorepo root for each Next app without removing unrelated user lockfiles.

## Acceptance and verification

Add regression coverage for the boundary and preserve authorized user flows. Relevant checks, typechecks and builds pass.


## Implementation and verification result

The implementation is included in this audit. Full workspace lint, production builds and type checks validate the affected source. See [verification evidence](README.md#verification).

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
