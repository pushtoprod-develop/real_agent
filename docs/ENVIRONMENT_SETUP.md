# Environment setup

| Target     | APP_ENV      | Supabase                                              | Deployment                                                      |
| ---------- | ------------ | ----------------------------------------------------- | --------------------------------------------------------------- |
| Local      | `local`      | CLI at `http://127.0.0.1:54321`                       | Next development or Vercel Development variables pulled locally |
| Staging    | `staging`    | Dedicated hosted project containing fictional records | Vercel Preview, stable protected staging origin                 |
| Production | `production` | Dedicated hosted project containing customer records  | Vercel Production, canonical HTTPS domain                       |

Enter `APP_ENV`, `NEXT_PUBLIC_WORKSPACE_MODE=supabase`, the matching `NEXT_PUBLIC_SUPABASE_URL`, and a canonical `APP_URL` for each target. Use the matching project publishable key in `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and the server key in `SUPABASE_SECRET_KEY`. Never put the server key, database password or SMTP credential in a public variable. In both hosted targets set `SUPABASE_STAGING_PROJECT_REF` and `SUPABASE_PRODUCTION_PROJECT_REF` to the same two approved, distinct project references. Copy each pair of opaque keys together from its approved project dashboard. Opaque keys do not encode a project reference the app can inspect. Verify them with staging sign-in and authenticated API checks. On Vercel expose the system environment variables so `VERCEL_ENV` is available to the build and runtime.

Use separate dashboard access, credentials and GitHub environments. Restrict production administrative access and keep preview access behind deployment protection. Provision hosted projects only after approval, and keep production exports out of staging. Use the normal registration and agency onboarding flow to create staging fixtures. Local seed credentials belong exclusively to local Docker.

## Auth and Storage

- Set Auth Site URL to the canonical `APP_URL`. Allow that origin's exact `/auth/callback` and `/auth/callback?type=recovery` URLs. Use the confirmation and recovery templates compatible with the app's PKCE callback. Verify both flows from a clean browser. Keep ephemeral Vercel URLs off the production allowlist.
- Local email goes to the CLI inbox. Set separate authenticated SMTP credentials and verified senders for hosted targets. Enable hosted email confirmation and leaked-password protection and configure Auth rate limits. Integrate and verify the CAPTCHA challenge before requiring CAPTCHA on the hosted Auth endpoint. Verify delivery and monitor bounces before onboarding.
- Apply the versioned policies and private `property-images` bucket in each project. Preserve agency-prefixed object paths, Storage RLS, subscription checks and short-lived signed URLs. Check uploads, signed URL reads and denied cross-agency requests in staging before release.
- Assign verified staff individually to `platform_admins` using the protected procedure in [Admin operations](ADMIN_OPERATIONS.md). Use separate identities for staging and production. Review access and rehearse revocation.
- Configure hosted Auth limits and plan a shared, distributed rate limiter for public signup, auth and abuse-sensitive application endpoints. Application-level distributed enforcement is a launch gate. See [Security verification](SECURITY_VERIFICATION.md).
