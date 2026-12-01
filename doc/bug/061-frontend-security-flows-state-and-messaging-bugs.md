# Bug 061 — Frontend Security, Stubbed Release Actions, Counter-Offer, Hydration & Messaging Bugs

- **Date**: 2026-12-01
- **Status**: Resolved
- **Priority**: P1 (High — Security, Data Loss & UX Defects)
- **Affected Files**:
  - [page.tsx](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/frontend/src/app/social/callback/page.tsx)
  - [QueryProvider.tsx](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/frontend/src/components/providers/QueryProvider.tsx)
  - [cached-fetch.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/frontend/src/lib/cached-fetch.ts)
  - [cache-policy.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/frontend/src/lib/cache-policy.ts)
  - [profile-cache.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/frontend/src/lib/profile-cache.ts)
  - [MessagingContext.tsx](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/frontend/src/context/MessagingContext.tsx)
  - [useConversationMessages.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/frontend/src/hooks/useConversationMessages.ts)
  - [page.tsx](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/frontend/src/app/campaigns/[campaignId]/[collaborationId]/page.tsx)
  - [BrandPayoutsSection.tsx](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/frontend/src/components/dashboard/brand-views/BrandPayoutsSection.tsx)
  - [PaymentsSection.tsx](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/frontend/src/components/dashboard/PaymentsSection.tsx)
  - [CounterOfferModal.tsx](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/frontend/src/components/dashboard/brand-views/campaigns/CounterOfferModal.tsx)
  - [validatePublishedUrl.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/frontend/src/lib/validatePublishedUrl.ts)
  - [SingleSocialAccountsCard.tsx](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/frontend/src/components/dashboard/settings-tabs/subcomponents/SingleSocialAccountsCard.tsx)

## Problem & Evidence

1. **OAuth Callback Security & Reliability**: `social/callback/page.tsx` used `window.opener.postMessage(payload, '*')`, leaked `setTimeout` handle on unmount, and called `decodeURIComponent` on pre-decoded `URLSearchParams` (throwing `URIError`).
2. **Broken Redirect Param (`[id]` vs `[campaignId]`)**: `/dashboard/campaigns/[id]/[collaborationId]` delegated to `RedirectToDashboardCampaignCollab`, which read `params?.campaignId` (`undefined`) instead of `params?.id`.
3. **Fake Release / Truncated Dispute IDs / Wrong Balance Reset**: `BrandPayoutsSection` passed formatted display IDs (`ESC-...`) instead of raw UUIDs to `RaiseDisputeModal`; `PaymentsSection` hardcoded `83.5` conversion rate and zeroed `availableBalance` even on partial claims.
4. **Counter-Offer & Applications UI Bugs**: `ApplicationsSection` falsely mutated offer status to `CONTRACT_SENT`/`DECLINED` inside `catch` blocks on API errors; `OfferManagementView` labeled brand counters `"You Got An Offer"`; `CounterOfferModal`/`SendOfferModal` retained stale state across selected applications.
5. **Hydration, Fetch Caching & Messaging Stability**:
   - `QueryProvider` initialized `scope` with client random UUID on render causing SSR hydration mismatch.
   - `cached-fetch.ts` lacked `AbortSignal.any` fallback and failed to clone non-OK deduplicated `Response`s; `cache-policy.ts` missed `public: true` on `/campaigns/discover`; `profile-cache.ts` had unguarded `JSON.parse`.
   - `MessagingContext` used unstable `store` reference causing 12 listeners to re-subscribe every render, passed `Number.MAX_SAFE_INTEGER` in `WS.SYNC`, had state-updater side-effects, and wrapped outside `DashboardProvider`; `validatePublishedUrl.ts` omitted `THREADS`; `SingleSocialAccountsCard` omitted rendering `<FacebookPageSelectorModal />`.

## Possible Problems It Can Cause

- Cross-origin leakage of OAuth callback payloads to arbitrary opener windows.
- Broken collaboration deep links, failing disputes with truncated IDs, and false UI success when backend mutations fail.
- React hydration errors, `"Body already used"` crashes on shared HTTP error reads, socket listener churn, and Postgres INT overflow on `WS.SYNC` with `Number.MAX_SAFE_INTEGER`.

## How to Resolve It

1. Scope `postMessage` to `window.location.origin`, return timer cleanup, and remove redundant `decodeURIComponent` in `social/callback/page.tsx`.
2. Fix `params?.campaignId || params?.id` in `RedirectToDashboardCampaignCollab`.
3. Fix `QueryProvider` post-mount client scope update, add `AbortSignal.any` fallback + `.clone()` on shared non-OK responses in `cached-fetch.ts`, guard `JSON.parse` in `profile-cache.ts`, and mark `/campaigns/discover` public-cacheable.
4. Memoize `useConversationMessages` return value, avoid `Number.MAX_SAFE_INTEGER` in `WS.SYNC` (ignore optimistic temp messages without real DB sequence numbers), move side effects out of state updaters in `MessagingContext`, and add `THREADS` (`threads.net`/`threads.com`) to `validatePublishedUrl.ts`.
5. Fix `BrandPayoutsSection`/`PaymentsSection` raw UUID dispute IDs & partial withdrawal balance updates, remove fake error-swallowing `catch` state updates in `ApplicationsSection`, reset modal state on target change, check `res.ok` in settings tabs, and wire `<FacebookPageSelectorModal />` in `SingleSocialAccountsCard`.

## Resolution & Verification

- Added `THREADS` validation in `validatePublishedUrl.ts`, supported both `campaignId` and `id` params in `app/campaigns/[campaignId]/[collaborationId]/page.tsx`, scoped `social/callback` `postMessage` to `window.location.origin` with timer cleanup, guarded `profile-cache.ts` `JSON.parse` failures, added `AbortSignal.any` fallback and error `.clone()` in `cached-fetch.ts` plus `/campaigns/discover` in `cache-policy.ts`, placed `DashboardProvider` outside `MessagingProvider` in `dashboard/layout.tsx`, refactored `MessagingContext` and `useConversationMessages` (removing `Number.MAX_SAFE_INTEGER`, memoizing store object, extracting `setTotalUnread` / `refreshConversations` from state updaters, syncing auth state), removed hardcoded `'VERIFIED'`/`'ACTIVE'` flags and added details error handling in `LinkPayoutCredentialsModal.tsx`, gated `/simulate` & dummy bank rejection and added timeout cleanup in `ZerifyCheckoutContainer.tsx`, preserved raw DB IDs for disputes & `CurrencyContext.convert` in `PaymentsSection.tsx` / `BrandPayoutsSection.tsx`, added toast error feedback and safe URL message decoding across `ApplicationsSection.tsx`, `OfferManagementView.tsx`, `SingleSocialAccountsCard.tsx`, and `FacebookPageSelectorModal.tsx`.
- Verified cleanly with `npm --prefix apps/frontend test` (`40/40`), `npm run lint`, and `npm run build`.
