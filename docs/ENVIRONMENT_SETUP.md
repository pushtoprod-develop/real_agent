# Environment setup

Realty Workspace has two environments, selected with `APP_ENV`.

| Environment | APP_ENV | Supabase                                       | Deployment                           |
| ----------- | ------- | ---------------------------------------------- | ------------------------------------ |
| Local       | `local` | Local CLI stack at `http://127.0.0.1:54321`    | `npm run dev` on the developer's Mac |
| Production  | `prod`  | One hosted project containing customer records | Canonical HTTPS domain               |

In both environments set `NEXT_PUBLIC_WORKSPACE_MODE=supabase`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` and a canonical `APP_URL`. In production also set `NEXT_PUBLIC_SUPABASE_URL` to `https://<project-ref>.supabase.co`, and set `SUPABASE_PROJECT_REF` for the release scripts. Local defaults to the local URL. Opaque keys come from the matching project dashboard. Never put the server key, database password or SMTP credential in a public variable. The app refuses to start when `APP_ENV` is missing in a production build, when production points at anything but a hosted project over HTTPS, or when demo mode is used outside `local`.

Keep production credentials and dashboard access restricted. Local seed credentials belong exclusively to local Docker.

## Auth and Storage

- Create one Google OAuth Web client per environment. Register `http://127.0.0.1:54321/auth/v1/callback` for local development and `https://<project-ref>.supabase.co/auth/v1/callback` for production. Store the hosted client credentials in the production project's Google provider settings.
- Set the production Auth Site URL to `APP_URL` and allow the exact `/auth/callback` URL. Enable Google. Turn the Email provider **off**: invitations are sent by the server and still work, while public email sign-up and password sign-in are refused. This stops someone pre-registering an invited address with their own password. Leave "Allow new users to sign up" on, because Google sign-in needs it. Replace the **Invite user** email template with the content of `supabase/templates/invite.html` and configure SMTP.
- Apply the versioned policies and the private `property-images` bucket with the migrations. Preserve agency-prefixed object paths and short-lived signed URLs. Check uploads, signed URL reads and denied cross-agency requests before release.
- Configure hosted Auth limits for sign-in. The database limits exports (5), imports (20) and invitation attempts (20) per agency per hour through `record_security_event`.
- Supabase's advisor warns that leaked-password protection is disabled. It does not apply while the Email provider is off, because nobody has a password. Enable it if password sign-in is ever turned on.
- Require Google 2-Step Verification for agency admins, and MFA for everyone with Supabase, GitHub or hosting access.
