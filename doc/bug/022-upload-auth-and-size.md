# Public upload and signing endpoints have no upload limits

Status: Resolved; verification recorded
Priority: P1

## Problem and evidence

FileUploadController has no JWT guard, issues Cloudinary upload signatures anonymously, and uses FileInterceptor with no file-size limit or type filter.

## Required behavior

Authenticate signature requests and uploads. Permit bounded image uploads (10 MB max) and the existing portfolio PDF flow (20 MB max), validate file content, and reject unsupported types.

## Acceptance and verification

Tests verify authentication metadata and reject oversized/non-image uploads before contacting Cloudinary.


## Implementation and verification result

file-upload.controller.spec.ts rejects disguised content and oversized images and preserves PDF uploads; HTTP smoke tests require a session for signing.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
