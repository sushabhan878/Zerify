---
paths: ["**/*.spec.ts", "**/*.test.cjs"]
---
# Testing

- Backend: Jest, in `src/**/*.spec.ts` or `apps/backend/test/*.spec.ts`. Mock Prisma and providers; never call live services.
- Frontend: `node --test` files in `apps/frontend/test`, listed in the package `test` script.
- A bug fix starts with a test that fails without it.
