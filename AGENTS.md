# Zerify — engineering guide for AI agents and contributors

Zerify is an influencer marketing marketplace (India first, INR): brands run campaigns, creators deliver content, money moves through Cashfree.

## Layout

| Path | What it is | Port |
| --- | --- | --- |
| `apps/backend` | NestJS 11 API under `/api/v1`, Prisma 5, PostgreSQL (Neon), Socket.IO | 4000 |
| `apps/frontend` | Next.js 15 (App Router), React 18, Tailwind 3 | 3000 |
| `apps/mobile` | Android and iOS app (Expo SDK 58, React 19). Installs on its own, outside the npm workspace: see its `README.md` | 8081 |
| `apps/landing-page` | Marketing site (Next.js 15) | 3003 |
| `apps/admin`, `apps/docs` | Placeholders (Next.js) | 3001, 3002 |
| `packages/*` | Shared `types`, `ui`, `shared-utils`, `tsconfig`, `eslint-config` | |
| `docs/` | PRDs, TRDs, architecture, ADRs (`docs/adr`) | |
| `render.yaml` | Backend deploy (Render, after CI passes). Frontends deploy on Vercel | |

Backend modules live in `apps/backend/src/modules/<name>`. Active: `auth`, `brand`, `influencer`, `campaign`, `payment`, `billing`, `social`, `messaging`, `review`, `currency`, `file-upload`, `mail`, `vip-access`. The rest (`admin`, `ai`, `analytics`, `chat`, `notification`, `organization`, `search`, `user`) are scaffolds with no routes.

## Commands

Node 24 (`.nvmrc`), npm 11 workspaces, Turborepo. Run from the repository root.

```bash
npm ci
npm run dev        # everything
npm test           # backend Jest + frontend node:test
npm run lint
npm run build
npm test --workspace=@zerify/backend -- <pattern>
```

Environment: copy `apps/backend/.env.example` and `apps/frontend/.env.example` to `.env`.

## Rules that prevent real damage

1. **Money is integer minor units** (`BigInt` paise). Never add, store or compare floats. Every balance change runs in a `$transaction`, with a row lock or a unique idempotency key.
2. **Payment state comes from the provider**, never from the client or a redirect. Only an explicit success counts as paid; unknown statuses stay pending.
3. **Every new route needs a guard.** There is no global auth guard. Add `JwtAuthGuard` plus an ownership guard for any resource addressed by id.
4. **Every request body needs a `class-validator` DTO.** The global pipe uses `whitelist: true`, so undecorated properties are silently removed.
5. **Database:** every schema change ships with a migration; CI replays them and fails on drift. Never run `prisma migrate reset`, drop data, or point `prisma db push` at a shared database without the owner's approval.
6. **Secrets** stay in `.env`. Never print, commit or copy them into docs, tests or logs.
7. **Deploys and merges are human decisions.** Do not push to `main`. `dev` is the active development branch; releases are a pull request from `dev` into `main`.

## Workflow

- Branch from `dev` and open pull requests into `dev`: `feat/…`, `fix/…`, `chore/…`, `docs/…`.
- Commits and PR titles follow [Conventional Commits](https://www.conventionalcommits.org/): `fix(payment): keep unknown payouts pending`.
- A change is done when `npm run lint`, `npm test` and `npm run build` pass, and behaviour changes have tests.
- Record significant design decisions as an ADR in `docs/adr` (start from `template.md`).

Area rules: [backend](.claude/rules/backend.md), [frontend](.claude/rules/frontend.md), [database](.claude/rules/database.md), [payments and security](.claude/rules/payments-security.md), [testing](.claude/rules/testing.md).
