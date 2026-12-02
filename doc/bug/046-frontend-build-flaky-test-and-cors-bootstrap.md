# Bug 046 — Frontend Layout Build Break, Flaky Async Test, Jest Test Exclusion & Permissive CORS/Timers

- **Date**: 2026-12-01
- **Status**: Resolved
- **Priority**: P1 (Build/CI Blocker & Hardening)
- **Affected Files**:
  - [layout.tsx](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/frontend/src/app/dashboard/layout.tsx)
  - [cache-components.test.cjs](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/frontend/test/cache-components.test.cjs)
  - [package.json](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/package.json)
  - [main.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/main.ts)
  - [outbox.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/messaging/outbox.service.ts)
  - [social.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/social/social.service.ts)

## Problem & Evidence

1. **JSX Parse Error in Dashboard Layout**: Duplicate lines at `apps/frontend/src/app/dashboard/layout.tsx:56` (`if (loading) {`) and `:174` (`<div className="h-screen w-screen bg-[#07090E] flex flex-col items-center justify-center text-white">`) broke both `@zerify/frontend#lint` and `tsc --noEmit`.
2. **Flaky Fixed-Delay Flush in Cache Component Tests**: `cache-components.test.cjs` relied on a single `setTimeout(resolve, 10)` `flush()` call right after resolving `fetch` inside React Query tests; under concurrent CPU load, microtask/state flushing missed the 10ms window and failed asserting `props.owner === "alice"`.
3. **Backend Jest Config Excluded `apps/backend/test/`**: `apps/backend/package.json` configured `"rootDir": "src"`, causing Jest to ignore specs inside `apps/backend/test/*.spec.ts`.
4. **Jest Worker Open-Handle Leak**: Running `npm --prefix apps/backend run test` emitted `A worker process has failed to exit gracefully and has been force exited` because `SocialService.onModuleInit` (`setInterval` without `.unref()` or `NODE_ENV=test` guard) and `OutboxService` `@Interval(2000)` could remain active when modules weren't explicitly destroyed.
5. **Global CORS Wildcard**: `apps/backend/src/main.ts` called `app.enableCors()` with no origin allowlist, letting any third-party origin issue credentialed/API browser requests.

## Possible Problems It Can Cause

- Broken TypeScript compilation, failing CI lint/typecheck gates, and failed production frontend builds.
- Nondeterministic CI test failures when Jest and Node test runners share CPU cores.
- Security regressions placed inside `apps/backend/test/` silently skipped by `npm test`.
- Stale worker processes or hanging CI jobs from un-unref'd interval timers.
- Cross-origin data exfiltration / CSRF surface against authenticated endpoints if browser requests omit strict origin allowlists.

## How to Resolve It

1. Remove the duplicate lines in `apps/frontend/src/app/dashboard/layout.tsx` and verify `tsc --noEmit` + `next lint` pass.
2. Add bounded `settleUntil(predicate)` helper in `apps/frontend/test/cache-components.test.cjs` instead of relying purely on a 10ms fixed timeout.
3. Update `apps/backend/package.json` Jest configuration to `"rootDir": "."` and `"roots": ["<rootDir>/src", "<rootDir>/test"]`.
4. Ensure `SocialService.onModuleInit` skips starting the 15-minute background polling interval during `NODE_ENV === 'test'` and calls `.unref?.()`, and guard `OutboxService.processPending` similarly in test mode.
5. Configure an explicit CORS origin allowlist in `apps/backend/src/main.ts` derived from `FRONTEND_URL`, `ALLOWED_ORIGINS`, and `LANDING_URL` (with localhost defaults in non-production).

## Resolution Log

- _Pending CORS allowlist & backend timer cleanup._

- Fixed duplicate TSX syntax in `apps/frontend/src/app/dashboard/layout.tsx`, stabilized `apps/frontend/test/cache-components.test.cjs` async settlement with `settleUntil(...)`, enabled `apps/backend/test/` in `apps/backend/package.json` Jest roots with `test/setup-env.js`, enforced origin-allowlisted CORS via `apps/backend/src/common/cors.config.ts` in `main.ts`, and prevented background interval hang via `.unref()` / test-env guards.
- Verified cleanly with `npm run lint` (`7/7` tasks), `npm run build` (`8/8` tasks), `npm --prefix apps/frontend test` (`40/40`), and `npm --prefix apps/backend test` (`35/35` suites, `302/302` tests).
