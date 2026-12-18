# Realty Workspace repository instructions

Realty Workspace is a mobile-first workspace for Indian real estate agencies. Follow the scope in `docs/DEVELOPMENT_PLAN.md` and update it with completed work, pending items and verification blockers.

- Use the App Router modular monolith, strict TypeScript, Tailwind semantic tokens and shadcn primitives. Keep Server Components as the default. Keep domain logic independent of React and validate future untrusted inputs with Zod.
- Reuse the shared fixture source for the demo. Keep production data access distinct. Develop inventory before customer management and matching.
- Keep matching deterministic, explainable and agency-scoped. Store whole INR rupees and use Indian display formatting.
- Keep owner contacts and internal notes out of customer-facing messages. Use fictional data in the demo. Keep credentials out of the repo. Verify sessions and memberships server-side alongside database and storage policies before onboarding tenants.
- Leave WhatsApp Business API, AI, native apps and PWA work to their scheduled phases.
- Run `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` and `npm run test:e2e` when applicable. Report execution results and any blockers.

- Save customer identity and requirement changes together. Use the shared matching engine for customer counts and dashboard statistics, and use only the sharing allowlist when generating customer-facing messages.

- Every member of an agency has access to all features. Only agency admins invite or remove agents, and invitations are created through the `invite_agent` database function before Supabase Auth sends the email. Billing and subscriptions have been removed; reintroduce them only as a scheduled phase.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
