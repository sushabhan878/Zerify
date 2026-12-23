---
paths: ["apps/backend/src/modules/payment/**", "apps/backend/src/modules/billing/**", "apps/backend/src/modules/auth/**", "apps/backend/src/modules/social/utils/**"]
---
# Payments and security

- Verify webhook signatures over the raw body before reading the payload.
- Handlers must be idempotent: providers redeliver.
- A timeout from a payout provider does not prove the transfer failed.
- Do not add new paths that accept card numbers or CVVs on our server.
- Compare secrets with `timingSafeEqual`; generate identifiers that matter with `crypto`.
- Changes here need tests for the failure path, not only success.
