# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Realty Workspace is a mobile-first workspace for Indian real estate agencies (properties, customers, deterministic matching, WhatsApp share drafts, agent invitations). Next.js App Router (v16, webpack build), React 19, strict TypeScript 6, Tailwind 4, shadcn/Radix, Zod 4, Supabase. `AGENTS.md` holds binding repo rules and warns this Next.js has breaking changes: read the relevant guide in `node_modules/next/dist/docs/` before writing Next code (note `src/proxy.ts` replaces `middleware.ts`). `docs/DEVELOPMENT_PLAN.md` defines scope and must be updated with completed work, pending items and verification blockers.

## Commands

Node >= 22.13, Docker and Supabase CLI 2.117.0 are needed for the local DB.

```sh
npm run dev                 # next dev on 0.0.0.0:3000
npm run build               # next build --webpack
npm run format:check        # prettier (npm run format to fix)
npm run lint                # eslint .
npm run typecheck           # next typegen && tsc --noEmit
npm test                    # vitest run (tests/unit/**, jsdom)
npx vitest run tests/unit/matching.test.ts            # single file
npx vitest run -t "name fragment"                     # single test by name
npm run test:e2e            # playwright; builds and serves on 127.0.0.1:3100 with synthetic keys, no auth/writes
npx playwright test tests/e2e/workspace.spec.ts        # single e2e file
```

Local database (wrapper around the Supabase CLI in `scripts/local-db.mjs`): `db:start`, `db:stop`, `db:status` (prints local keys for `.env.local`), `db:reset:local`, `db:seed:local`, `db:types` (regenerates `src/lib/supabase/database.types.ts`), `db:test` (SQL tests in `supabase/tests`), `db:diff`. See `docs/LOCAL_DEVELOPMENT.md` for seed accounts. Before finishing work run format:check, lint, typecheck, test, build, and test:e2e when applicable, and report results/blockers.

## Architecture

**Two workspace modes**, chosen by `NEXT_PUBLIC_WORKSPACE_MODE` (`src/features/workspace/client.ts`, `src/lib/supabase/config.ts`):

- `demo`: browser-local persistence (versioned localStorage keys such as `propvia:properties:v1`) with fictional fixtures; only valid with `APP_ENV=local` and no Supabase keys. Unit tests force this mode (see `vitest.config.mts`).
- `supabase` (default): authenticated, agency-scoped persistence. `supabaseConfig()` throws unless `APP_ENV` is `local` (local stack, loopback URLs) or `prod` (hosted `*.supabase.co` project, HTTPS `APP_URL`) and matches `NODE_ENV`. Env vars are listed in `.env.example`.

**Feature modules** in `src/features/{properties,customers,matching,team,dashboard,workspace}` own their schema (Zod), pure domain logic, repository and UI. Repositories (`repository.ts`) are asynchronous contracts with a demo localStorage adapter; `use-*.ts` hooks subscribe views to repository changes (same tab and cross-tab). Pages are Server Components that mount client views, so prerendering never touches localStorage. `actions.ts` files are server actions for the Supabase path. Customer + requirement changes are saved together in one write.

**Matching** (`src/features/matching/engine.ts`) is pure, deterministic and explainable; dashboard and customer counts must use this same engine. Customer-facing WhatsApp text comes only from the sharing allowlist in `whatsapp.ts` (never owner contacts or internal notes). Rules: `docs/MATCHING_ENGINE.md`.

**Auth/session**: `src/proxy.ts` refreshes Supabase session cookies on every request; `src/lib/supabase/server.ts` is the server client; Google OAuth callback in `src/app/auth/callback`; emailed invitations land on `src/app/auth/confirm` (token hash verified server-side, template in `supabase/templates/invite.html`). Verify sessions and memberships server-side, never trust client scope.

**Routes** (`src/app`): `(dashboard)` = workspace (properties, customers, matching, dashboard, settings incl. `settings/team`), `(account)` = login/register/account (`/account` joins an invited user to their agency or lets them create one), `settings/import` (admin Excel import, `features/import`), `api/export` and `api/import/template` (admin only). Shared layout in `src/components/layout`, shadcn primitives in `src/components/ui`.

**Database** (`supabase/migrations`, timestamped SQL): agencies, memberships, RLS, grants hardening, private image storage and team invitations. Roles are `ADMIN` (creates the agency, manages the team) and `AGENT`; both can use every feature, and access is membership-only (`private.is_member`). Invitations go through the `invite_agent` / `accept_agency_invitation` / `revoke_agent_invitation` / `remove_agent` functions. Changes to tables need matching grants/RLS and regenerated types. Docs: `docs/DATABASE.md`, `DATABASE_MIGRATIONS.md`.

## Conventions that matter

- No duplicate records: a customer is unique per agency by mobile number (`customers_agency_phone_key`), a property by normalised title + city + locality + society + transaction + type + BHK (`properties_agency_listing_key`, price excluded). Keep `src/features/properties/duplicates.ts` in step with that index. Excel import skips rows that already exist and is otherwise all-or-nothing via `server_import_records`; see `docs/IMPORT.md`.
- Money: property/customer amounts are whole INR rupees with Indian formatting (lakh/crore).
- Use fictional data in local; no credentials in the repo (`.env*.local` are local only).
- Billing was removed; reintroduce it only as a scheduled phase. WhatsApp Business API, AI, native apps and PWA are scheduled for later phases; don't build them early.
- Tests: unit/component tests in `tests/unit`, shared fictional fixtures in `tests/fixtures`, e2e in `tests/e2e`. Reuse the shared fixture source for the demo.
- Deployment is Netlify/Vercel (`netlify.toml`, `vercel.json`); see `docs/DEPLOYMENT.md` and `docs/ENVIRONMENT_SETUP.md`.
