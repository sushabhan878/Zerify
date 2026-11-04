# Unit tests inherit live database and media credentials

Status: Resolved; verification recorded
Priority: P1

## Problem and evidence

Importing the generated Prisma client loads the backend .env into test processes. Auth regression tests observed the real configured Google client ID rather than isolated values, and FileUploadService tests instantiate the real Cloudinary client before calling uploads.

## Required behavior

Initialize Jest with explicit test-only secrets and empty external service credentials before application imports. Point any accidentally instantiated database client at an unreachable local test endpoint. Network behavior in unit tests must be mocked.

## Acceptance and verification

The full suite passes with deterministic test credentials and without relying on the project's actual .env or external services.

## Implementation and verification result

The full suite runs with test/setup-env.js before imports and no live service credentials. The HTTP smoke suite replaces Prisma and external providers.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
