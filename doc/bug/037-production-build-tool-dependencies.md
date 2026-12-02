# Backend lists development CLI tooling as production dependencies

Status: Resolved; verification recorded
Priority: P2

## Problem and evidence

The backend package lists @nestjs/cli and typescript in dependencies. This includes the CLI's vulnerable development-only dependency chain in production-only installations.

## Required behavior

Keep runtime libraries in dependencies and build/generator tooling in devDependencies. Build environments install development dependencies before compiling; deployment runs the emitted dist files.

## Acceptance and verification

Build and unit tests pass, and production-only audit reports exclude tool-only chains. README explains the supported Node version and build installation workflow.

## Implementation and verification result

The implementation is included in this audit. Full workspace lint, production builds and type checks validate the affected source. See [verification evidence](README.md#verification).

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
