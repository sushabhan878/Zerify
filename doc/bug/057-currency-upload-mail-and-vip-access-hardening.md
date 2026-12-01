# Bug 057 — Currency 1:1 Fallback & Cache Ordering, File Upload DB Bloat/PDF Type, Mail OTP Logging & VIP Enumeration

- **Date**: 2026-12-01
- **Status**: Resolved
- **Priority**: P1 (High — Security, Reliability & Data Integrity)
- **Affected Files**:
  - [currency.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/currency/currency.service.ts)
  - [convert-currency.dto.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/currency/dto/convert-currency.dto.ts) (or inline DTO in controller)
  - [frankfurter.provider.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/currency/providers/frankfurter.provider.ts)
  - [file-upload.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/file-upload/file-upload.service.ts)
  - [file-upload.controller.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/file-upload/file-upload.controller.ts)
  - [mail.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/mail/mail.service.ts)
  - [vip-access.controller.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/vip-access/vip-access.controller.ts)
  - [vip-access.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/vip-access/vip-access.service.ts)

## Problem & Evidence

1. **Currency Bugs**:
   - Unknown currency codes silently fell back to a `1:1` rate instead of rejecting with `BadRequestException`.
   - `convert` accepted negative, zero, or `NaN` amounts (`!dto.amount || dto.amount < 0`).
   - `dbRates` ordered `desc` iterated forward overwriting newer DB rates with older rows in the rate map.
   - Emergency hardcoded baseline rates were cached for a full `1h` (`ONE_HOUR_MS`) instead of a short recovery TTL, suppressing FX recovery.
   - Sequential unawaited 23-query DB upsert loop stalled cold refreshes; `getRates` coalescing race re-invoked `loadRates` across concurrent waiters; `FrankfurterProvider` leaked fetch `setTimeout` handle.
2. **File Upload Bugs**:
   - PDFs were uploaded to Cloudinary using `resource_type: 'image'` instead of `'raw'` / `'auto'`, breaking non-image document uploads.
   - Silent fallback returned huge inline base64 data URIs (`<= 20MB` stored into Postgres DB profile fields!) when Cloudinary failed or wasn't configured in production.
   - Cloudinary upload signature endpoint lacked constrained folder/allowed format bounds.
3. **Mail Service Bugs**:
   - Logged plaintext OTP verification codes to application logs outside strict local dev/test flags, and `fetch(...)` calls to Resend lacked `AbortSignal.timeout`.
4. **VIP Access Bugs**:
   - Public `/vip-access` waitlist POST had no rate limiting (`@Throttle`) and returned distinct responses allowing email enumeration.

## Possible Problems It Can Cause

- Financial conversions between unknown or mis-spelled currencies return `1:1` (`100 XYZ === 100 INR`)!
- Base64 bloat up to 20MB stored into PostgreSQL `User`/`Deliverable`/`Campaign` rows causing DB exhaustion and slow queries.
- Plaintext user OTPs exposed in production log aggregators; hanging HTTP requests without timeouts.
- Waitlist spam/bot DoS and registered-email harvesting via `/vip-access`.

## How to Resolve It

1. Reject unsupported currencies with `BadRequestException`, validate `Number.isFinite(amount) && amount > 0` in currency DTO/service, process DB exchange rates oldest-to-newest (or keep first-seen newest), cap emergency baseline fallback cache TTL to short recovery window (`60s`), coalesce shared USD snapshot promise cleanly, batch DB rate persistence properly, and clear `FrankfurterProvider` timeout in `finally`.
2. Use appropriate `resource_type: 'raw'` for PDFs (`application/pdf`), remove silent base64 data-URI DB fallback for uploads (except explicit local test fallback if configured, never 20MB blobs), and restrict Cloudinary upload signature folders & allowed formats by authenticated user/purpose.
3. Redact/suppress OTP values in `MailService` logs and attach `AbortSignal.timeout(10000)` to HTTP mail calls.
4. Add throttling and uniform non-enumerating responses on `/vip-access`.

## Resolution & Verification

- Enforced supported-currency validation and finite positive amount checks (`ConvertCurrencyDto` + `CurrencyService`), preserved newest DB FX rates, isolated 60s baseline fallback TTL, wrapped `FrankfurterProvider` and `OpenExchangeRatesProvider` `clearTimeout` in `finally`, restricted `FileUploadService` folder allowlist, `'raw'` PDF resource type, and inline base64 fallback cap (`<=256KB`, non-prod only), prevented OTP logging and non-production Ethereal fallback bypasses in `MailService` when `NODE_ENV=production`, and unified duplicate email responses in `VipAccessService`.
- Verified in `apps/backend/test/auth-billing-services-audit.spec.ts`, `src/modules/currency/currency-cache.spec.ts`, `src/modules/file-upload/file-upload.service.spec.ts`, and `src/modules/vip-access/vip-access.controller.spec.ts`.
