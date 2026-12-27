# Build the mobile app with Expo, outside the npm workspace

- **Status:** Accepted
- **Date:** 2026-12-26
- **Authors:** AI Agent

## Context & Problem Statement

Creators and brands need Zerify on Android and iOS with the same features and look as the website. The website runs React 18 and Next.js 15, while current React Native needs React 19.

## Decision Drivers

- One codebase for both platforms, using the TypeScript the team already writes
- The website's dependencies must not change
- No new way for payment data to reach our servers

## Considered Options

- Expo app in `apps/mobile` with its own lockfile
- Expo app inside the root npm workspace
- The website inside a WebView

## Decision Outcome

Chosen option: an Expo app in `apps/mobile` with its own lockfile, because npm would otherwise hoist two React versions into one `node_modules` and break either the app or the website.

The app calls the existing API with a bearer token kept in the device's secure storage. Payments open Cashfree's hosted checkout, and the app shows a payment as paid only after the API confirms it.

### Positive Consequences

- The website, backend and their lockfile are unaffected.
- The app can upgrade Expo and React on its own schedule.

### Negative Consequences

- `npm ci`, lint and tests run separately in `apps/mobile`, so CI has an extra job.
- API types are copied into `src/services` and must be kept in step with the backend.
