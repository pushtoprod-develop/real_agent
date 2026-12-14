# Supabase staging and security verification

This is a draft integration, not a production-readiness certification. Use an isolated staging project with fictional records. Never point test scripts or reset commands at production.

## Configuration

1. Follow [Environment setup](ENVIRONMENT_SETUP.md) and [Deployment](DEPLOYMENT.md) for the isolated staging project and protected Vercel Preview deployment.
2. Configure the staging Google OAuth client and Supabase Google provider. Use the canonical staging Site URL and allow its exact `/auth/callback` URL.
3. Use the reviewed staging migration workflow and compare hosted history and drift as described in [Database migrations](DATABASE_MIGRATIONS.md). Generate committed database types from the local migration chain.
4. Open the protected staging preview. Register with a Google test user, create an agency and verify the seven-day trial. Sign out and sign back in with Google. Verify the existing agency and session renewal. Rehearse an existing verified account linking to Google with its original agency membership before disabling the Email provider.
5. With two independently registered users and agencies, exercise property and customer create/edit/archive/restore and matching in separate browser contexts. Repeat after refresh and from another browser. Verify an agency cannot create another owner or change subscription or plan details. Do not use real customer data.
6. Using each user's real access token and the publishable key, issue direct REST requests for the other agency's rows and attempts to insert/update/delete tenant data, change a subscription, call the privileged server functions, and create membership. Check for denied writes and zero cross-tenant rows. Test anonymous access. Verify trial/paid boundary times and that expiry retains records. Call the four admin RPCs from a normal agency JWT and confirm `42501`; then provision one verified platform admin and exercise the fictional manual-payment flow, duplicate-reference rejection and suspension/reactivation. The existing PostgreSQL tests emulate Auth and are not a substitute for this step.

## Export

Agency owners can download `/api/export` from the account page, including archived properties, customers and requirements, as versioned UTF-8 JSON. It contains private owner and customer contact details; handle it as sensitive data. Expired and cancelled agencies may export; suspended agencies must contact support. JSON avoids CSV formula execution, but any future conversion to spreadsheets must neutralise formula-leading values. The export reads pages and tables separately, so it is not a transactionally consistent snapshot during concurrent edits. Default PostgREST maximum rows must be at least 1,000; larger datasets are paginated. Keep files out of source control and avoid retaining them longer than necessary. Application-level rate limiting is not yet implemented.

## Backups and recovery

Before handling real records, select a Supabase plan with appropriate backups/PITR, document retention and recovery objectives, restrict backup access, and rehearse a restore into a separate isolated project. Verify restored Auth, database records, policies and storage objects; database backups do not necessarily restore object contents. Record the results and repeat periodically. Never test restoration against production.

## Remaining gates

Actual current-JWT and API isolation tests for the latest hardening migration, multi-user/concurrent writes, real email delivery, reliable distributed application rate limiting, staging observability and backup restoration are not verified. Private image Storage and persistent shortlists are implemented, but their latest live lifecycle tests remain outstanding. Protect secrets, rotate any exposed key, and avoid logging payloads, tokens, exports or personal information. Do not onboard real agencies until these gates pass.

## Live staging verification — 10 December 2026

The linked project received all migrations through `20261211165516_admin_manual_billing`. Publishable and server keys connected successfully, email authentication is enabled, and anonymous property access was denied. Two temporary confirmed users and agencies were created without sending email; the previous live run confirmed agency isolation, a seven-day trial, rejected direct property/subscription/membership changes, rejected privileged RPC access and rejected expired-trial writes while retaining reads. All test records were removed. The latest shortlist, image, export-only and protected admin-payment boundaries still require a fresh current-JWT run.

The security advisor flagged authenticated execution of `create_agency` and `request_billing` (intended public RPC entry points requiring ongoing review), and execution grants on an existing `public.rls_auto_enable` event-trigger function. Review the latter with Supabase before changing platform-managed behavior. An authenticated browser test also passed sign-in, agency onboarding, property persistence, customer creation and matching, and its fictional records were removed. Actual confirmation and recovery email delivery, callback configuration, paid-period scenarios, rate limiting and backup restoration remain unverified.
