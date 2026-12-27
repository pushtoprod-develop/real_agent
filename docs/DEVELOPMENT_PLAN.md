# Development plan

| Phase                 | Scope                                                                                                                 |
| --------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 1. Foundation         | Scaffold, design tokens, workspace shell, route previews, fictional dashboard, test tooling and project docs          |
| 2. Property inventory | Validated forms, search and filters, scalable listing, add/edit/detail and archive/restore backed by demo persistence |
| 3. Customers          | Customer CRUD, validated requirement management, search and filters                                                   |
| 4. Matching           | Eligibility, scoring, explanations, shortlisting and WhatsApp sharing                                                 |
| 5. Supabase           | Email authentication, membership, RLS, private image storage, migrations and generated types                          |
| 6. Pilot readiness    | Security and responsive verification, CI/CD, Vercel and onboarding                                                    |
| 7. Future features    | Evaluate catalogue, reminders, importing, billing and mobile features after feedback                                  |

## Phase 1 implementation

- [x] Configure Next.js, strict TypeScript, Tailwind, Geist, shadcn, linting and formatting.
- [x] Add landing and five workspace routes with dashboard, responsive navigation and demo profile.
- [x] Add shared fictional data, derived statistics and read-only module previews.
- [x] Add Vitest, React Testing Library and Playwright coverage.
- [x] Document architecture, product scope, database plan and agent conventions.

## Phase 1 verification

- Formatting, ESLint, TypeScript and the production build passed on Node.js 24.
- Vitest passed all 3 unit and component tests.
- Playwright passed both Chromium projects. The tests exercise all five workspace routes, desktop collapse, mobile drawer dismissal, the profile menu and horizontal overflow.

## Phase 2 inventory

- [x] Add the typed property model, validation, versioned browser repository and 34 fictional listings.
- [x] Implement inventory search, filters, sorting, pagination, desktop table and mobile cards and filter sheet.
- [x] Implement create, detail and edit routes, plus archive confirmation and restoration.
- [x] Share property data with the dashboard and scripted matching preview.
- [x] Cover validation, formatting, queries, persistence and component interactions with automated tests.

## Phase 2 verification

- Formatting, lint, TypeScript and the production build passed.
- Vitest passed all 14 tests, including 8 unit and 6 component tests.
- Playwright passed all 4 tests across desktop and mobile Chromium. The lifecycle tests cover adding, searching, editing, reloading, archiving, restoring and verifying dashboard totals. They also check pagination and horizontal overflow. The mobile run checks the filter drawer and rent range validation.

The Phase 2 acceptance checklist is complete. Phase 3 starts with customer records and structured requirements. Browser-local persistence and access to fictional data remain demo limitations.

## Phase 3 customers

- [x] Add separate customer and requirement models, validated storage and 18 fictional customers.
- [x] Add customer listing, search, combined filters, sorting, pagination, and create, edit and details routes.
- [x] Support multiple locality and BHK preferences, conditional fields, transaction-specific budgets and archive/restore.

## Phase 4 matching

- [x] Add the shared eligibility, scoring, explanations and ranking engine.
- [x] Connect matching to the existing inventory, customer routes and dashboard.
- [x] Add ranked filters, shortlisting, eligibility reconciliation, and a privacy-filtered WhatsApp preview and clipboard fallback.

## Phase 3 and 4 verification

- [x] Customer and property data persist across refreshes. Browser tests cover creating requirements, sale and rental matching, reduced budgets, reserved properties, and customer archive and restore.
- [x] Unit and component tests cover tenant eligibility, criterion scores and explanations, display rounding, deterministic ties, shortlist updates, safe message fields and clipboard fallback.
- [x] Formatting, strict TypeScript, production build, all 31 Vitest checks and all 8 Playwright checks passed. ESLint exited successfully with four warnings in a generated workspace hook.
- [x] Dashboard and customer match counts use repository data and the shared engine.

The next phase is Supabase integration. Preserve the repository contracts, implement authenticated agency membership and PostgreSQL row-level security, and verify isolation before handling real records.

## Demo data cleanup

New workspaces start empty. Existing bundled sample records are removed by their original IDs when each browser repository loads. User-created records are retained, and automated fixtures live under `tests/fixtures`.

## Subscription groundwork

- [x] Inspect Auth, agency membership, database persistence and RLS prerequisites.
- [x] Add central price catalogue and public monthly and annual pricing.
- [x] Add trial, expiry, cancellation, renewal, entitlement and revenue rules with unit tests.
- [ ] Implement and verify Supabase Auth, agency provisioning, property and customer persistence, RLS and secure export.
- [ ] Add versioned billing migrations, atomic founding allocation and database enforcement.
- [x] Add owner billing, protected platform administration, manual payment verification and audit ledger. Revenue reporting remains pending.
- [ ] Run cross-tenant, transactional and end-to-end billing verification.

The public demo route has been removed. Authenticated agency persistence and owner billing requests use the linked Supabase workspace; platform administration and payment verification remain separate launch gates. See [billing architecture](BILLING_ARCHITECTURE.md) and [admin operations](ADMIN_OPERATIONS.md).

Verification for the implemented slice passed with strict TypeScript, formatting, the production build, 39 Vitest tests and 10 Playwright tests. ESLint reported zero errors and four existing warnings in a generated workspace hook. A local production server also rendered both configured contact links using a fictional email address. Database security and operational billing tests are pending the backend.

## Supabase and billing implementation in progress

- [x] Add a draft agency, membership and subscription migration with atomic seven-day trial creation, owner-scoped billing reads and idempotent owner requests.
- [x] Add Supabase SSR client, session refresh, login, registration, agency creation and an owner billing request screen.
- [x] Execute the migration and initial ownership, expired-access and duplicate-request checks against an isolated PostgreSQL 15 instance with an emulated Supabase Auth identity.
- [ ] Configure a Supabase project and verify full Auth and RLS behavior against Supabase, including real JWTs and concurrency.
- [x] Connect validated Supabase-backed property and customer repositories and protect normal workspace routes. Database mutations run through server-only, agency- and subscription-checked transactions; customer and requirement changes are atomic.
- [ ] Verify actual Supabase authentication and RLS with real JWTs, concurrent requests and a configured test project. Configure image storage policies and secure export.
- [x] Complete the trusted manual payment activation workflow, protected administration and payment/audit records. Subscription notifications and revenue reporting remain pending.

The adapters were tested against an isolated PostgreSQL instance with an emulated Auth identity and then connected to a live Supabase project. The server-only secret key is required for transactional writes. Trial and active-period checks reject writes after expiry; current live JWT boundary tests and operational gates remain in [P0 launch readiness](P0_LAUNCH_READINESS.md). Do not onboard real customers until those gates are complete.

## Live integration security work

### RC1 feature freeze and final verification (2026-12-12)

- [x] Freeze the MVP feature set without adding new business modules.
- [x] Record the hosted Supabase project status, migration history and Advisor findings.
- [x] Run the current local format, typecheck, unit/component, lint and production-build checks.
- [x] Run the available Playwright desktop/mobile checks; keep staging-dependent workflows explicitly skipped.
- [ ] Complete real-JWT isolation, email delivery, paid lifecycle, rate-limit, backup/restore, scale and physical-device evidence.

The RC1 verification log and launch-readiness documents were removed with the billing system.

### Demo-readiness update (2026-12-10)

- [x] Keep fictional Prime Properties fixtures isolated to tests and recording scripts.
- [x] Remove the public demo entry point and protect normal workspace routes with Supabase Auth.
- [x] Redirect newly created agencies to an onboarding checklist in the dashboard.
- [x] Include the current workspace agent and agency identity in prepared WhatsApp drafts.
- [x] Add persistent property image uploads, saved shortlists and editable agent profile details.
- [ ] Verify image/shortlist lifecycles with current live JWTs and complete scale testing before onboarding real agencies.

- [x] Explicitly revoke direct tenant-table writes and remove permissive property write policies; privileged writes remain server-only.
- [x] Add email callback, password recovery and an owner-only JSON data export, with local authorization checks.
- [x] Document staging setup, Auth configuration, recovery and security verification.
- [ ] Configure a dedicated Supabase staging project, generate types and verify real Auth/JWT sessions, direct API tenant isolation, callback delivery, expired/paid transitions and persistence across devices.
- [x] Enforce database-side grace/read/export-only boundaries for workspace reads, shortlist writes and image Storage writes; owner export uses a server-only path.
- [ ] Add distributed rate limiting, test backups/restoration, enable leaked-password protection and complete an independent security review.

Local PostgreSQL uses emulated identities and cannot prove real Supabase behavior. Do not onboard real users until the outstanding security gates are complete.

## Initial live Supabase checks

- [x] Link the newly created test project, apply all versioned migrations, and generate database types.
- [x] Verify real Auth sessions and two-agency API isolation with temporary test accounts, seven-day trial creation and expiry; remove the temporary data.
- [x] Verify sign-in, agency onboarding, property persistence, customer creation and matching in a browser against the hosted test database; remove the test records.
- [ ] Verify actual email confirmation and password recovery, paid access and the remaining security and operational gates. Review [P0 launch readiness](P0_LAUNCH_READINESS.md) and test backup recovery before real onboarding.

- [x] Show the verified account email and provide sign-out in the workspace profile menu; verified against a temporary Supabase account.

- [x] Display the verified agency name in the dashboard and workspace navigation; verified dashboard isolation with two temporary live test agencies.

## Netlify deployment preparation (2026-12-12)

- [x] Add a secret-free `netlify.toml` with the Next.js SSR build command, `.next` publish directory and Node.js 24 runtime.
- [x] Configure Netlify secret scanning to omit only intentionally public `NEXT_PUBLIC_*` configuration values; the server-only Supabase secret remains scanned.
- [x] Verify the production build with `npm run build`.
- [x] Push the initial application commit to the configured GitHub `main` branch.
- [ ] Connect the GitHub repository to Netlify and configure production environment variables.
- [ ] Update Supabase Auth Site URL and callback allowlist for the deployed HTTPS origin.
- [ ] Re-run hosted Auth, agency isolation, billing lifecycle, image storage and mobile verification before onboarding real agencies.

## Environment separation

- [x] Validate local, staging and production configuration at build and runtime. Pin distinct hosted project identities and restrict demo mode to local.
- [x] Add Docker-backed local DB commands, fictional subscription and billing fixtures, environment setup, immutable migration guidance, and gated GitHub release workflows.
- [x] Apply all 16 migrations to fresh local Postgres and verify the reset path, repeatable seed, SQL authorization and regenerated types. The local schema diff found no changes in public, private or Storage. A local bootstrap provides the hosted platform function referenced by an existing migration.
- [x] Run the unit suite and public-route Playwright checks. Confirm reset, SQL tests and browser tests reject production targets.
- [x] Verify the isolated local HTTP stack on CLI 2.117.0. The local launcher ignores existing linked-project metadata. Current-JWT and browser checks covered registration, PKCE confirmation through the local inbox, seeded sign-in, agency isolation, inventory and customer reads, shortlist writes, subscription rules, owner export, billing admin access, and private Storage uploads and signed reads.
- [ ] Configure approved hosted projects, GitHub environments and reviewers, production backup evidence, Vercel scopes and SMTP. Compare current hosted migration history and drift, then verify staging Auth, Storage, current-JWT isolation and release smoke checks.

## Google authentication

- [x] Replace account entry with Supabase Google OAuth and reuse the canonical PKCE callback. Remove the app’s password and recovery screens.
- [ ] Configure Google OAuth clients for local, staging and production. Verify new and returning accounts and existing agency membership on staging before disabling hosted email sign-in.

- [x] Show an existing-workspace message when a returning Google user enters through registration. Keep the authenticated session available and show the Sign in link.

## Team invitations and billing removal

- [x] Remove billing, pricing, subscriptions, trial and grace-period gating, platform administration and the related code, tests and documents. Every agency member has access to all features.
- [x] Rename the `OWNER` role to `ADMIN`. Agency creation now creates the admin membership and profile only.
- [x] Add `agency_invitations` and the `invite_agent`, `accept_agency_invitation`, `revoke_agent_invitation`, `remove_agent` and `list_agency_team` functions in migration `20261218090000_team_invitations_remove_billing`.
- [x] Add Settings → Team for admins to invite, cancel and remove agents, the `/auth/confirm` invitation route, and the Supabase invite email template.
- [x] Pass format, lint, TypeScript, build, 54 Vitest tests and the public Playwright checks. The migrations, SQL tests and seed ran against a scratch PostgreSQL 15 instance with emulated Supabase Auth and Storage schemas.
- [x] Verified on the local Supabase stack (Colima): `npm run db:reset:local`, `db:test`, `db:seed:local` and `db:types` pass. The generated types differ from the hand edit only in function order. The browser-driven invitation flow and the emailed link remain unverified.
- [ ] Configure hosted staging and production Auth: the invite email template using `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite`, Site URL, redirect URLs and SMTP. Then verify an invitation end to end.

The billing sections above are superseded by this change and kept as history.

## Two environments

- [x] Reduce environments to `local` (local Supabase) and `prod` (one hosted project). Remove `staging`, `VERCEL_ENV` mapping and the paired project-ref checks. `APP_ENV` is `local` or `prod`, and production requires a `*.supabase.co` URL and an HTTPS `APP_URL`.
- [x] Make the hosted release workflow and `scripts/hosted-migrations.mjs` production-only, driven by `SUPABASE_PROJECT_REF`.
- [x] Point the Supabase MCP server at the local stack, and rewrite the environment and deployment documents.
- [ ] Rename existing GitHub and host variables: set `APP_ENV` to `local` or `prod`, replace the two project-ref variables with `SUPABASE_PROJECT_REF`, and delete the `staging` GitHub environment and `develop` branch rules.

## Excel import

- [x] Add admin-only bulk import of properties and customers from `.xlsx` at Settings → Import, with a downloadable sample workbook (`/api/import/template`) and a committed copy in `docs/samples/`. See [IMPORT.md](IMPORT.md).
- [x] Validate every row with the existing property and customer schemas, report problems by sheet, row and column, and import nothing if any row fails.
- [x] Add `server_import_records`, which re-checks the admin role and saves all rows in one transaction. Each import creates new records, so importing the same file again duplicates them by design.
- [x] Cover parsing, the server action and the database function (`npm run db:test`) with tests. The sample was imported twice into a local agency, producing two distinct sets of records, and then removed.
- [ ] The upload form has not been exercised in a browser. The signed-in path (session, file upload, result panel) is covered by the unit tests and a direct database run only.

## White-label phase 1: brand config (2026-12-19)

Done: `src/lib/brand.ts` (Zod-validated env settings, Realty Workspace defaults, 4.5:1 contrast check); every visible "Realty Workspace" string and the export/import-template file names read from it; metadata, icons and colour overrides in `layout.tsx`; `Brand` renders `<assetDir>/icon.png` when set; `ALLOW_AGENCY_SIGNUP` gates `/account` and `createAgency`; migration `20261219090000_app_settings_agency_signup.sql` adds `app_settings.agency_signup_open`, checked by `create_agency`; unit tests in `tests/unit/brand.test.tsx` and a SQL test in `supabase/tests/foundation.sql`. The `propvia:` storage keys, events and cookie are unchanged on purpose.

Verified: format, lint, typecheck, unit tests, build, `db:test` and regenerated `database.types.ts`.

Pending: e2e run with a test brand, sample `public/brands/<slug>/` assets, update DEPLOYMENT.md and ENVIRONMENT_SETUP.md. Phase 2 (onboarding script, release matrix) and later phases are not started.

## Loading-state feedback

- [x] Add a `loading` prop to `Button` (spinner, disabled, `aria-busy`), a `SubmitButton` for server-action forms (`useFormStatus`, pending label, screen-reader announcement) and `LinkStatusIcon` (swaps a link's icon for a spinner while navigation is pending).
- [x] Property and customer forms now stay busy until the next page has opened, because the redirect runs in a transition. Previously the button reset as soon as the save finished. They show the current step ("Saving…", "Uploading photo 2 of 3…", "Saved. Opening property…"). On the customer form only the clicked button shows the spinner.
- [x] Apply the same feedback to Google sign-in, create agency, sign out (page and menu), invite, remove and cancel invitation, profile save, Excel import, archive and restore dialogs, demo resets, image delete, sidebar links and property View/Edit links.
- [x] Unit tests in `tests/unit/loading-states.test.tsx`. Format, lint, typecheck, unit tests and e2e (build included) pass.
- [ ] Not yet checked by hand in a browser against the signed-in Supabase workspace, and not tested on a throttled network.

## UI/UX audit fixes

- [x] Confirm before removing an agent, cancelling an invitation and deleting a photo (`ConfirmActionForm` and `ConfirmDialog` in `components/ui/confirm-dialog.tsx`). The confirm button shows progress, and a failure stays visible in the dialog.
- [x] Errors and warnings no longer auto-dismiss (`Feedback`, inventory toast). They have a dismiss button. Success messages still fade. Feedback boxes use the dark theme tokens instead of pastel colours.
- [x] Phone numbers are tap-to-call with a WhatsApp link (`PhoneLink`) in the customer list, customer detail and property owner details. Unparseable numbers and the fictional 555-01xx range stay plain text.
- [x] Tables have screen-reader captions, and the customer table date uses `<time>`.
- [x] The customer list shows a count on "Filters" and removable chips for active filters.
- [x] Shared `Pagination` for customers and inventory: scrolls to the top on page change and announces the page.
- [x] Replace `window.confirm` for "Discard unsaved changes?" with the shared dialog. Discarding also clears the saved local draft.
- [x] Sortable column headers with `aria-sort` where the engines support a sort: Property and Price on inventory, Customer and Updated on customers. Clicking an active header steps back to the default order.
- [x] Remember page, filters, search and sort when returning to the customer and property lists (`useSessionState`, per browser tab).
- [x] Sticky table headers, a search clear button and `autoComplete="off"` on customer and property fields.
- [x] Light theme (Light, Dark, Auto in the account menu, saved per browser, Auto by default). A custom brand colour overrides the theme primary in both themes, so a custom brand must read well on dark and light backgrounds.
- [x] Checked in a browser against demo data at 390, 1280 and 1600px. The 8-column customer table did not fit at 1280px (rows over 200px tall, numbers split mid-word), so tables now appear from 1536px and a 3-column card grid is used below that. The Actions column is wider.
- [ ] Not checked: the signed-in Supabase views, the remembered-view behaviour in a real browser (unit tested only) and the light theme with a custom brand colour.

## Duplicate prevention

- [x] Customer mobile number is unique per agency (`customers_agency_phone_key`, archived customers included). A property is unique by normalised title, city, locality, society, transaction type, property type and BHK (`properties_agency_listing_key`; price excluded). Migration `20261221090000_prevent_duplicate_records.sql`.
- [x] Excel import skips existing and repeated rows and reports the counts; invalid rows still reject the whole file. Adding or editing by hand shows a clear message. The demo (localStorage) repositories enforce the same rules (`duplicates.ts`).
- [x] Unit tests for both repositories, the server action message and the import result, plus SQL tests in `supabase/tests/business_mutations.sql`.
- [ ] **Production:** the migration stops while duplicates exist, and production holds test data with many (about 8 copies of each of 6 listings and customer numbers repeated up to 4 times in `test_agency`). Remove that data first, then apply the migration. No table changed, so the generated types stay as they are.
- [ ] Two genuinely different listings with an identical title, location, society, type and BHK cannot both be added; give them distinct titles (for example with the floor or unit number).

## Pre-delivery security fixes (2026-12-27)

- [x] Invitations need consent. `/account` shows each open invitation with Accept and Decline, several agencies can invite the same address, and nobody is joined automatically. Migration `20261227090000_invitation_consent.sql`.
- [x] A failed photo upload no longer blocks saving: a retry updates the saved property and skips photos already uploaded. Long file names are shortened to the 160-character limit.
- [x] Photos are now compressed on Safari (iPhone, iPad) too. Safari cannot write WebP and was sending PNG files of about 4 MB; it now sends JPEG. Not yet checked on a real device.
- [x] The home page uses the configured tagline, has no demo text, and offers sign-in instead of registration when agency sign-up is closed.
- [x] Removed the seven `private.backup_*_20261227_*` tables from production.
- [ ] **Production:** apply the invitation migration, then deploy this build straight after. In between, the old build cannot join invited users (they see the create-agency form).
- [ ] **Production:** turn off the Supabase Email provider. Checked on the local stack: invitations still work, and email sign-up and password sign-in are refused.
- [x] **Production:** removed two empty agencies and closed agency sign-up in the database (`agency_signup_open = false`), because this installation serves one client.
- [ ] **Production:** set `ALLOW_AGENCY_SIGNUP=false` on the host and redeploy, and confirm the remaining agency's name and admin with the client.

## Invited user sent back to /account (2026-12-27)

- [x] After accepting an invitation, "Open workspace" returned to `/account` until the page was reloaded. The browser reused workspace pages preloaded before joining, whose layout redirects non-members. Accepting an invitation and creating an agency now clear those pages, and `/account` hides the settings links until the user is a member. Reproduced and verified on a production build against the local stack with an emulated Android phone.
- [x] **Production:** the invitation migration is applied, the Email provider is off and `ALLOW_AGENCY_SIGNUP=false` is set.
- [ ] **Production:** the Supabase **Invite user** email template still uses the default link instead of `supabase/templates/invite.html`.

## Customer-data security (2026-12-27)

- [x] Log and limit exports, imports and invitations per agency (`security_events`, migration `20261227120000_security_events.sql`). Each action stops if it cannot be logged.
- [x] SQL tests for cross-agency customer, requirement and shortlist reads, and `npm run db:test:isolation`, which checks isolation over HTTP with real access tokens on the local stack.
- [x] Leaked-password protection is not needed while sign-in is Google-only.
- [x] **Production:** applied the security events migration. This build can now be deployed.
- [ ] **Production:** confirm that a Google account without an agency reads no customer rows.
- [ ] **Production:** test a restore into a separate restricted project. Storage photos are not part of database backups and need their own copy.
- [ ] Turn on Google 2-Step Verification for agency admins, and MFA for Supabase, GitHub and hosting accounts.
- [x] Permanent customer deletion on request (DPDP Act): see below.

## Property photo carousel (2026-12-27)

- [x] The property page shows photos in one carousel on mobile and desktop: swipe, previous/next buttons, arrow keys, thumbnails and a photo counter. Whole photos are shown instead of cropped ones.
- [ ] Not checked with real uploaded photos in the signed-in Supabase workspace.

## Data export removed (2026-12-27)

- [x] Removed the admin JSON export: the `/api/export` route, its link on `/account` and its unit tests. Earlier export items in this plan no longer apply. The smoke check now tests anonymous access to `/api/import/template` instead.
- [x] The database is unchanged, so no migration is needed. `security_events` keeps its past `EXPORT` entries.
- [ ] The app no longer offers a copy of an agency's data, so the backup restore test above is the only recovery route.

## Permanent customer deletion (2026-12-27)

- [x] Agency admins can delete an archived customer for good. `delete_customer_permanently` (migration `20261227150000_permanent_customer_deletion.sql`) checks the role and the archived state, then removes the shortlist, requirements and customer in one transaction. `customer_deletions` keeps only the agency, who and when.
- [x] SQL tests with two agencies (including a forced mid-delete failure), the HTTP isolation check, unit tests, and a phone-sized browser run against the local stack.
- [x] **Production:** migration applied on 2026-12-27. The build that uses it is not deployed yet.
- [ ] Database backups still hold deleted customers until they expire. Confirm the retention period with the client.
- [ ] The unused `leads` table is not linked to customers, so deletion does not touch it.

## Follow-up reminders (2026-12-27)

- [x] One next follow-up per customer (date, optional time, note, responsible agent), with completed ones kept as history. Migration `20261228090000_follow_up_reminders.sql`.
- [x] Dashboard "Today" list: overdue, today and upcoming, Mine / Everyone, call and WhatsApp buttons, done-with-result-and-next-date in one step.
- [x] SQL tests with two agencies, the HTTP isolation check, unit tests, and a phone-sized browser run against the local stack with the device in another time zone.
- [x] **Production:** migration applied on 2026-12-27. The build that uses it is not deployed yet.
- [ ] Not checked on a physical phone. Phone notifications and repeating reminders are out of scope.

## Site visits (2026-12-27)

- [x] Book a visit from the customer page (shortlist or inventory), move, cancel and record the outcome, then offer the next follow-up. Migration `20261229090000_site_visits.sql`.
- [x] Visits appear in the Today list and on the customer and property pages. Booking warns when the agent has another visit within an hour.
- [x] WhatsApp confirmation drafts use only the property title, locality and city.
- [x] SQL tests with two agencies, the HTTP isolation check, unit tests, and a phone-sized browser run against the local stack.
- [x] **Production:** migration applied on 2026-12-27. The build that uses it is not deployed yet.
- [ ] Not checked on a physical phone.

## Slow list updates after saving (2026-12-27)

- [x] Saved follow-ups and visits appeared only after many seconds, so they looked missing until a refresh. Each save made every view on the page reload, several times over, one request after another. A save now reloads only the lists it can change, identical requests share one call, and a tab ignores its own cross-tab message. Measured with 1 s added per request: follow-up 13 s to 2.3 s, visit 22 s to 5.4 s.
- [x] Follow-up and visit saves now answer with the new list, and visit forms use data the page already loaded. Measured the same way: follow-up 1.3 s, visit 1.3 s, one request before each appears. No migration.
- [ ] Not yet deployed or checked against production.
