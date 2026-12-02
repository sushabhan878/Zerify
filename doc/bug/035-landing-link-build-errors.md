# Landing navigation links fail the production lint gate

Status: Resolved; verification recorded
Priority: P1

## Problem and evidence

Production builds expose internal navigation anchors in both apps' Navbar/Footer components that fail Next's no-html-link-for-pages rule. This blocks frontend and landing-page deployment.

## Required behavior

Use next/link for internal route and hash navigation while preserving external URLs, mail links and intentional cross-application navigation.

## Acceptance and verification

Both Next production builds pass their lint/type gates, and links retain the same destinations.

## Implementation and verification result

The implementation is included in this audit. Full workspace lint, production builds and type checks validate the affected source. See [verification evidence](README.md#verification).

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
