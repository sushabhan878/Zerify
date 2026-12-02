# Application caching

Zerify uses disposable read caches at the browser, backend, and static asset layers. PostgreSQL remains authoritative for writes, authorization, eligibility checks, wallets, payment actions, payout accounts, and asset access. Cache configuration and response policies are explicit allowlists; a new endpoint stays live until its policy is reviewed.

## Backend and Upstash

`apps/backend/.env` is loaded when starting the backend from either its workspace or the repository root. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` to the REST credentials of an active Upstash database. In the Upstash console, select the database's Details → Connect → REST configuration with Read-Only Token unchecked; the standard token can populate and invalidate cached data. These are server-only secrets. `REDIS_URL` is a separate TCP setting and does not configure this REST cache. Restart the backend after changing its environment file.

| Setting             | Default                      | Purpose                                                                             |
| ------------------- | ---------------------------- | ----------------------------------------------------------------------------------- |
| `CACHE_ENABLED`     | `true`                       | Set `false` to bypass read caching                                                  |
| `CACHE_NAMESPACE`   | `zerify:<NODE_ENV>:reads:v1` | Isolate environments that share Redis; override for staging and preview deployments |
| `CACHE_TIMEOUT_MS`  | `700`                        | Per-operation deadline, clamped to 250–2000 ms                                      |
| `CACHE_MAX_ENTRIES` | `500`                        | Bound the development memory cache and concurrent local cache fills                 |

When both REST settings exist, `ReadCacheService` uses Upstash and does not keep a shadow copy of mutable read models in local memory. When Redis fails, requests use the original source; a 10-second circuit avoids repeatedly waiting on a failed cache. Missed invalidations are replayed before that process resumes cached reads. Without REST settings, development uses a bounded in-memory cache. Source errors are propagated and are never cached as successful data.

Read models belong to a small set of groups: profiles, directory, campaigns, reviews, and reference. Each group has a shared random version. A read captures versions before loading its source; a successful mutation changes the affected versions after its handler completes. A late old read can populate only an old, unreachable generation. Entries expire naturally, without Redis key scans or `FLUSHDB`. This prevents a concurrent cache fill from undoing invalidation across server instances.

Invalidation acknowledgements are tied to each version token: an older completion cannot discard a newer failed invalidation. Missing Redis version keys are initialized atomically with SET NX, so eviction cannot resurrect an old initial snapshot. Profile and social services invalidate dependent groups in a single batch. Cached payloads preserve Prisma Decimal values and large positive/negative integers as JSON-safe values; coalesced readers receive independent objects.

Concurrent misses for the same versioned key are combined within each backend process. Cache fills are bounded, payloads over 1 MB are skipped, and expiry is jittered downward by up to 10%. Redis is still an eventually consistent optimization: missed cross-process invalidations during an outage are bounded by the entry TTL. Direct database changes outside the application require explicit invalidation or waiting for expiry.

## Coverage and freshness

| Data                                                                                         | Backend cache maximum           | Browser freshness                                            | Update rule                                                                                                     |
| -------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Creator and brand directory                                                                  | 60 seconds                      | 30 seconds                                                   | Profile/social/review/campaign changes invalidate dependent groups                                              |
| Campaign discovery base query                                                                | 30 seconds                      | 15 seconds, per session and filters                          | Campaign changes invalidate the base query; user-specific matching is calculated separately                     |
| Display profile summaries                                                                    | 60 seconds, per user and role   | 60 seconds                                                   | Profile/social edits invalidate summaries; the dashboard requests only its user's role                          |
| Brand overview and creator analytics                                                         | 30 / 60 seconds                 | 30 seconds                                                   | Workflow, payment, profile and social changes invalidate dependent groups                                       |
| Review questions / supported currencies                                                      | 1 hour                          | 1 hour                                                       | Expiry; review changes also invalidate review questions                                                         |
| Public average ratings                                                                       | 60 seconds                      | 60 seconds                                                   | Review changes                                                                                                  |
| Display exchange rates                                                                       | Existing 1-hour snapshot policy | 5 minutes                                                    | Timestamped rate snapshots; expired persistent browser snapshots are ignored                                    |
| Campaigns, applications, offers, participants, deals, deliverables and network               | Live backend                    | 15 seconds, per session                                      | Related successful mutations invalidate browser queries                                                         |
| Saved creators / connected-account metrics                                                   | Live backend                    | 30 seconds, per session                                      | Brand/social changes                                                                                            |
| Currency preference                                                                          | Live backend                    | 60 seconds, per session                                      | Preference change                                                                                               |
| Recent conversation history                                                                  | Live backend                    | Up to 50 messages in each of 20 conversations for 60 seconds | Always reconciled with the live server on reopen; sockets update active history and invalidate inactive history |
| Full profile/settings responses, beneficiary details, bank/tax fields, saved UPI identifiers | Live backend                    | No persistent data cache                                     | Fetch from the source; retain only necessary component state                                                    |
| Authentication, eligibility, balances, payments, payouts, disputes, signed assets            | Live backend                    | No response caching                                          | Always fetch current state for decisions/actions                                                                |

Browser and server TTLs can add together for another user's updates: for example, a cached directory response can be up to about 90 seconds old if no relevant client event arrives. The caller's successful mutations invalidate its browser immediately; other tabs receive invalidation through a broadcast channel, and collaboration system events refresh affected views. TTL is a backstop, not a substitute for those events.

## Browser behavior

One TanStack Query client backs the frontend. Existing `fetch` call sites use `cachedFetch`; it preserves independently consumable `Response` objects, HTTP error handling, request signals, and bypass behavior for external URLs. Query keys include a memory-only session scope, data group, normalized URL/filter parameters, authentication mode, credentials mode, and relevant representation headers. Tokens never become query keys. Unknown routes, requests with different explicit credentials, and authoritative endpoints bypass the cache.

Account/token changes and expired tokens rotate the scope and cancel old reads. Logout and cross-tab authentication changes clear private query/form/message state. Full profiles and connected-account form data use an expiring, sanitized, session-scoped memory helper rather than `localStorage`. Old persistent profile/social/payment caches are discarded. Saved campaign IDs are stored under account-specific keys. Theme and display preferences remain available.

The dashboard summary and brand overview use observed query hooks, with background refresh on focus/reconnect. Existing form-heavy discovery, campaign, application, shortlist, deal, and collaboration screens subscribe to invalidation and reload through the shared cache. `cache: 'reload'` or `'no-cache'` forces a network read when using `cachedFetch`; `'no-store'` also prevents retaining the generic API response. Requests with an explicit abort signal bypass that generic response cache to preserve caller cancellation; observed query hooks own their data and deduplication directly. Browser query entries are limited to 150 inactive results; response bodies over 1 MB are not retained.

Only token, user ID, role, and expiry affect the session scope; editing a display name does not cancel a pending save or discard drafts. The provider preserves its first query and remounts private views only when the account scope changes. HTTP 403 responses remain normal, consumable error responses and do not clear unrelated queries. The API helper preserves caller-provided Headers and explicit credentials, and automatically attaches the session token only to the configured backend origin and API path.

Display summaries are never passed as complete editable profiles. Brand settings wait for authoritative settings before enabling forms and show Retry after a failed initial read. Collaboration caches reconcile once per real reconnect, even when no conversation is selected. Ordinary message updates do not trigger reconnect invalidation. Recent message entries are copied, expired entries are deleted, and an empty server history removes the old cache.

Backend API middleware sets `Cache-Control: private, no-store` and varies by Authorization before guards run, including on rejected sessions and roles. This prevents the browser HTTP cache or a CDN from retaining private API bodies; the application memory cache is controlled explicitly. Static landing pages/docs retain Next.js static rendering. Fixed-name public assets in the frontend and landing site use one-hour revalidation. Next.js continues to manage immutable, content-hashed JavaScript/CSS/font assets. Admin and docs currently contain static placeholder pages and have no dynamic data cache to configure.

## Verification and operations

Run from the repository root:

```powershell
npm run cache:check
npm --prefix apps/frontend run test:cache
npm --prefix apps/backend test -- --runInBand
npm --prefix apps/frontend run lint
npm --prefix apps/backend run lint
npx tsc --noEmit --incremental false -p apps/frontend/tsconfig.json
npx tsc --noEmit --incremental false -p apps/backend/tsconfig.json
```

The connection check performs a PING, write-permission check, cache-hit check, and invalidation check in a unique disposable namespace, then deletes only its probe keys. It prints no credentials. `ENOTFOUND` means the saved REST hostname did not resolve; confirm the endpoint in Upstash before retrying. `NOPERM` means the token lacks required command permissions: use the database's standard read/write REST token, rather than a read-only token. This cache requires PING, GET, MGET, SET, MSET, and DEL permissions.

`ReadCacheService.getStats()` reports per-process hits, misses, writes, errors, invalidations and combined requests. Inspect the browser Network panel for repeated requests when navigating back to a screen, applying filters, saving changes, and switching accounts. Compare source query counts and latency under representative traffic before choosing longer TTLs. No production latency improvement is claimed from unit tests alone.

On 6 November 2026, the follow-up review passed all 261 backend tests and 32 frontend cache/component tests. In addition to reuse, deduplication, expiry, bounds, personalized campaign matching and sensitive-route bypass, these verify version-key eviction, overlapping invalidation acknowledgements, Decimal/bigint serialization, initial query lifecycles, account changes, mounted-view mutation refresh, settings failures/retries, HTTP error semantics, abort signals, cross-origin credential isolation and reconnect behavior. An HTTP integration test warms a summary, checks authorization on cache hits, mutates the profile and confirms the next read is fresh. Backend compilation, frontend and landing-page production builds, lint, and TypeScript checks passed. Earlier live HTTP checks against an isolated production server confirmed one-hour revalidation for fixed images and one-year immutable caching for hashed JavaScript and fonts. Verification-only TypeScript edits were restored to their pre-build state, preserving the existing development build junction.

Live Upstash verification passed on 6 November 2026 after the database's existing standard read/write REST token replaced the read-only token in the ignored `apps/backend/.env`. `npm run cache:check` exited successfully: connection, cache hit, and invalidation all reported `ok`, with two cache writes, one hit, one invalidation, and zero errors. The initial DNS `ENOTFOUND` and write-permission `NOPERM` blockers are resolved. The probe deleted only its own disposable keys. No backend was listening on port 4000 during this check; the next backend start will load the updated credentials.

Production builds can be verified alongside the running development server without modifying the existing `.next` junction:

```powershell
$env:ZERIFY_NEXT_DIST_DIR = '.next-cache-verification'
npm --prefix apps/frontend run build
Remove-Item Env:ZERIFY_NEXT_DIST_DIR
```

Next.js may add the verification output to `tsconfig.json` and `next-env.d.ts` during that build. These generated-only edits do not belong in an application change. The normal backend build also runs Prisma generation; if Windows reports a locked Prisma engine DLL, compile the unchanged generated schema with `npx nest build` from `apps/backend` and regenerate later when the process holding the DLL is stopped.
