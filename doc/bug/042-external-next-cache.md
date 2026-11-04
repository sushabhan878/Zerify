# Turbo cannot archive the frontend's external Next build junction

Status: Resolved; verification recorded
Priority: P2

## Problem and evidence

On this Windows workspace apps/frontend/.next is an existing junction to C:/Users/susha/.zerify-next-build/frontend. The full root build succeeds but Turbo warns that its archive attempts to write outside the repository while caching BUILD_ID.

## Required behavior

Preserve the existing junction and its contents. Disable artifact caching for this frontend build task so Turbo does not archive paths outside the workspace; retain caching for other packages.

## Acceptance and verification

Root builds succeed without the unsafe archive warning, and no external files or junction targets are moved or deleted.

## Implementation and verification result

The frontend build task now disables caching while other workspace build caches remain enabled. The existing junction is preserved.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
