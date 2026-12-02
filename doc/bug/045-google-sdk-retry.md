# Google sign-in can hang after the SDK script fails to load

Status: Resolved; verification recorded
Priority: P2

## Problem and evidence

loadGoogleScript leaves the script element after a load error. The next sign-in attempt sees that element and waits for another load/error event that will never occur. There is also no timeout for a stalled SDK request.

## Required behavior

Share one in-flight SDK load across simultaneous sign-in attempts, remove failed script elements so retries can start fresh, and settle stalled loads with an error after a bounded timeout. Preserve the real Google OAuth flow.

## Acceptance and verification

Failed/stalled SDK loading resolves false instead of hanging; a later attempt can create a fresh script; concurrent attempts share the same request. Frontend lint, type checking and production build pass.

## Implementation and verification result

Three isolated VM checks execute the actual transpiled SDK loader and verify shared loading, failure/retry and timeout cleanup. See reports/google-sdk-retry.json.
