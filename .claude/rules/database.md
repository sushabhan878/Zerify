---
paths: ["apps/backend/prisma/**"]
---
# Database

- `schema.prisma` is the source of truth. The committed migrations create only part of it.
- Schema changes need a migration file and an owner's review before reaching a shared database.
- Prefer additive changes; renames and drops need a two-step rollout.
- Index foreign keys and columns used in filters. Money columns are `BigInt` minor units.
- Seed scripts are for disposable databases only.
