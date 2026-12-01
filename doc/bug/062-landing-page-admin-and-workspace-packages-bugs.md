# Bug 062 — Landing Page Duplicate IDs/Copy/Navigation, Admin Env Exposure & Workspace Package Strictness

- **Date**: 2026-12-01
- **Status**: Resolved
- **Priority**: P2 (Medium — UX, Consistency & Build Tooling)
- **Affected Files**:
  - [Hero.tsx](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/landing-page/src/components/landing/Hero.tsx)
  - [EarlyAccessSection.tsx](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/landing-page/src/components/landing/EarlyAccessSection.tsx)
  - [FaqSection.tsx](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/landing-page/src/components/landing/FaqSection.tsx)
  - [Footer.tsx](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/landing-page/src/components/landing/Footer.tsx)
  - [Navbar.tsx](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/landing-page/src/components/landing/Navbar.tsx)
  - [NotificationToast.tsx](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/landing-page/src/components/landing/NotificationToast.tsx)
  - [next.config.js](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/landing-page/next.config.js)
  - [package.json](file:///c:/Users/susha/OneDrive/Desktop/Zerify/packages/shared-utils/package.json)
  - [package.json](file:///c:/Users/susha/OneDrive/Desktop/Zerify/packages/types/package.json)
  - [package.json](file:///c:/Users/susha/OneDrive/Desktop/Zerify/packages/ui/package.json)

## Problem & Evidence

1. **Duplicate `id="waitlist"` Breaking Scroll Links**: Both `Hero.tsx:17` and `EarlyAccessSection.tsx:63` use `id="waitlist"`, causing Footer `/#waitlist` links to scroll back to the top hero instead of the waitlist form.
2. **Creator Fee Contradiction & Placeholder Links/Timers**: `FaqSection.tsx` claims 0% cut on creator payouts while the platform fee is 7% on creator withdrawals (`InfluencerWithdrawFundsModal.tsx`). `Navbar` lacks a mobile menu drawer (`hidden md:flex`), `NotificationToast` leaks inner `setTimeout` timers on unmount, `next.config.js` hardcodes production redirect `https://app.zerify.in/social/callback` and misses basic security headers.
3. **Workspace Packages Missing `"strict": true` & `"build"`**: `packages/shared-utils`, `packages/types`, and `packages/ui` lack `"strict": true` in their `tsconfig.json` and `"build"` scripts in `package.json`.

## Possible Problems It Can Cause

- Broken anchor navigation on the marketing site and unreachable mobile header links.
- Legal/trust mismatch between FAQ payout copy and actual 7% withdrawal fee.
- Weak TypeScript checking across shared packages imported by backend and frontend.

## How to Resolve It

1. Give `Hero.tsx` a distinct hero section ID (`id="hero"`) so `#waitlist` uniquely targets `EarlyAccessSection.tsx`; clean up `NotificationToast.tsx` inner timeout on unmount; update FAQ payout copy accurately; add accessible mobile navigation menu & dropdown Escape handling in `Navbar.tsx`; add env-configurable `APP_URL` redirect & security headers in `apps/landing-page/next.config.js`.
2. Enable `"strict": true` and add `"build": "tsc --noEmit"` cleanly on `packages/shared-utils`, `packages/types`, and `packages/ui` (verifying no breakages across dependents).

## Resolution & Verification

- Changed `apps/landing-page/src/components/landing/Hero.tsx` section ID to `id="hero"` (eliminating duplicate `#waitlist` ID with `EarlyAccessSection`), updated `FaqSection.tsx` pricing transparency copy, added full hide-timer cleanup in `NotificationToast.tsx`, added responsive mobile menu drawer and `aria-expanded` attributes in `Navbar.tsx`, replaced hardcoded `/social/callback` destination and added baseline security headers in `apps/landing-page/next.config.js`, and enabled `"strict": true` (`rootDir: "src"`, `outDir: "dist"`) plus `"build": "tsc"` across `packages/shared-utils`, `packages/types`, and `packages/ui`.
- Verified cleanly with `npm --prefix apps/frontend test` (`40/40`), `npm run lint` (`7/7` tasks), and `npm run build` (`8/8` tasks).
