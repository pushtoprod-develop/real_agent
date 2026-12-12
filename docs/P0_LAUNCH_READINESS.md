# P0 launch readiness audit

Audit date: 12 December 2026  
Target: linked Supabase project `dmbubncnlwhlumzftogk` and the current repository

This is an evidence log, not a production certification. `IMPLEMENTED` means the
code or schema exists. `VERIFIED` means the behavior was observed in the stated
environment. Items that require dashboard access, a controlled mailbox, a second
device or a restore rehearsal remain `BLOCKED` until evidence is recorded.

## Executive result

**CONDITIONAL for restricted demonstrations; NO-GO for paid production onboarding.**

The RC1 evidence log is maintained in
[docs/RELEASE_CANDIDATE_RC1.md](RELEASE_CANDIDATE_RC1.md). This audit does not
convert implementation into a production claim when external verification is
unavailable.

The linked Supabase project is healthy, all local migrations are represented in the
remote migration history, tenant-scoped repositories and RLS are present, and the
local automated suite passes. The audit also added database enforcement for
shortlist and Storage mutations, export-only reads and the service-key image path.

Paid launch is still blocked by live evidence gaps: real confirmation/recovery email
delivery, two-current-JWT isolation tests for the latest schema, subscription
paid/grace/export-only transitions, admin provisioning, distributed rate limiting,
backup/Storage restore, large-data measurements and physical Android/iPhone/WhatsApp
checks. The protected platform payment-verification flow is now implemented but
has not yet been exercised with a provisioned admin and fictional payment.

## P0 status matrix

| Requirement                                      | Implementation                                  | Verification                                                                  | Evidence / blocker                                                                                                                                                                                      |
| ------------------------------------------------ | ----------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Agency-scoped properties, customers and matching | IMPLEMENTED                                     | VERIFIED (previous live staging run)                                          | Live test evidence is documented in `docs/SUPABASE_STAGING.md`; repeat after migration `p0_access_hardening` before onboarding.                                                                         |
| Seven-day trial and owner billing requests       | IMPLEMENTED                                     | VERIFIED for trial creation/request idempotency; paid activation NOT VERIFIED | `create_agency` creates a seven-day trial. Protected admin payment-verification is implemented in migration `20261211165516_admin_manual_billing`; provision an admin and run the staging workflow.     |
| Persistent shortlists                            | IMPLEMENTED                                     | NOT_STARTED for latest live RPC                                               | `shortlists` table and UI exist. Latest migration routes add/remove/clear through `mutate_shortlist`; run refresh, second-session, cross-agency and expiry tests.                                       |
| Private property images and signed URLs          | IMPLEMENTED                                     | NOT_STARTED for latest live policies                                          | Private bucket, metadata and cleanup exist. Latest migration gates Storage read/write by subscription; run upload, refresh, other-agency denial and delete tests.                                       |
| Profile/contact settings                         | IMPLEMENTED                                     | VERIFIED in browser previously; live regression pending                       | `update_agent_profile` is an authenticated security-definer RPC with agency membership check.                                                                                                           |
| Grace and export-only enforcement                | IMPLEMENTED                                     | NOT_STARTED live boundary test                                                | `private.can_read` permits reads only through grace; the dashboard layout now redirects after grace, and `GET /api/export` remains owner-scoped for export-only. Test controlled timestamps in staging. |
| Owner-only export                                | IMPLEMENTED                                     | PARTIAL                                                                       | Owner/status checks and pagination exist; export now includes shortlist and image metadata. Rate limiting and post-grace live proof remain missing.                                                     |
| Auth, confirmation and recovery email            | IMPLEMENTED                                     | BLOCKED                                                                       | Callback and recovery routes exist. Actual SMTP delivery/link use has not been observed with a controlled mailbox.                                                                                      |
| Platform administration/manual payment           | IMPLEMENTED                                     | NOT VERIFIED                                                                  | Protected admin RPCs, payment ledger, idempotency and audit events are live. Provision a verified admin and run concurrent, cross-agency and state-transition tests before paid onboarding.             |
| Distributed rate limiting                        | NOT_STARTED                                     | NOT_STARTED                                                                   | No shared limiter is present for auth, reset, exports, image uploads or billing requests.                                                                                                               |
| Backup and restore                               | NOT_STARTED                                     | BLOCKED                                                                       | No isolated restore rehearsal or Storage-object recovery evidence. See `docs/BACKUP_RECOVERY.md`.                                                                                                       |
| Performance at representative scale              | IMPLEMENTED pagination; NOT_STARTED measurement | BLOCKED                                                                       | Pagination reads in 1,000-row pages; no 100/1,000-property timing run has been recorded.                                                                                                                |
| WhatsApp device verification                     | IMPLEMENTED                                     | VERIFIED by unit/component tests only                                         | Desktop draft/copy behavior is covered. Android, iPhone and WhatsApp Web physical-device checks remain required.                                                                                        |

## Live Supabase evidence

- Project status: `ACTIVE_HEALTHY`, Supabase Postgres 17.
- Remote migration history contains 16 migrations through
  `20261211190331_three_day_grace_period`, including the P0 access/grant
  hardening, manual billing, billing detail, one-pending-request and
  three-day-grace-period migrations (the local files use those remote versions).
- Public tables and the private `property-images` bucket are present; tenant tables
  have RLS enabled. `founding_customer_allocations` and `subscription_events` have
  RLS with no client policies by design (service/admin audit data).
- Security Advisor after hardening: no anonymous execution finding for
  `rls_auto_enable`; current findings are four intentional RLS-without-policy
  informational findings, ten authenticated security-definer RPC warnings and
  disabled leaked-password protection. Enable leaked-password protection in
  Supabase Auth before launch.
- Public/anon table grants for `profiles`, `property_images` and `shortlists` are
  removed; authenticated clients have only profile CRUD and image/shortlist SELECT.
- Performance Advisor reports 17 informational unindexed foreign keys and three
  unused indexes. These are not a launch blocker at current scale, but must be
  reviewed before a large catalogue is onboarded.
- Health Advisor returned no findings.

## Local automated checks

| Command                         | Result                                                                                                                                           |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run typecheck`             | PASS                                                                                                                                             |
| `npm test -- --run`             | PASS — 52 tests / 13 files                                                                                                                       |
| `npm run lint`                  | PASS with 6 warnings; no errors                                                                                                                  |
| `npm run format:check`          | PASS                                                                                                                                             |
| `npm run build`                 | PASS (`next build --webpack`)                                                                                                                    |
| `npm run test:e2e`              | PASS — 4 desktop/mobile auth-gate and pricing tests; 6 staging-dependent workflow tests skipped because no controlled staging user is configured |
| `npx supabase db lint --linked` | BLOCKED in this environment (CLI hung without output); Supabase MCP advisors were queried directly                                               |

## Required before a paid pilot

1. Configure leaked-password protection, SMTP sender, Site URL and exact callback
   allowlists; observe confirmation and recovery links in a controlled mailbox.
2. Run two current authenticated JWT sessions through direct REST/RPC/Storage
   isolation tests, including the new shortlist and subscription gates.
3. Provision a verified platform administrator and verify protected payment
   activation, renewal, cancellation, suspension and append-only payment/audit
   records, or keep billing manual outside Propvia and do not represent an agency
   as paid in the app.
4. Run controlled trial/grace/export-only/suspended/cancel-at-period-end tests.
5. Rehearse database plus Storage restore in a separate project and record results.
6. Add a deployment-level distributed limiter and measure representative datasets.
7. Complete Android, iPhone and WhatsApp Web checks without sending a message.
