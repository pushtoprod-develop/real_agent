# Database migrations

Use `main` for production releases, `develop` for staging integration, and `feature/*` for local work. Create new migrations with `supabase migration new descriptive_name`. Keep applied migrations immutable. Use follow-up migrations for fixes. Review DDL for locks, authorization, rollback and compatibility with the currently deployed application.

Rebuild the disposable local database with `npm run db:reset:local`, run `npm run db:test`, then use `npm run db:types` and review the generated diff. Seed separately with `npm run db:seed:local`. `supabase/roles.sql` supplies a local compatibility function before migrations. Hosted Supabase provides that function. The hosted workflow excludes role, seed and Vault changes.

## Hosted history and schema drift

Use a verified direct database connection to the intended project, with IPv6 connectivity and TLS hostname verification. Configure `SUPABASE_STAGING_PROJECT_REF` and `SUPABASE_PRODUCTION_PROJECT_REF` from independently verified project identities. Load `HOSTED_DATABASE_URL` through your secret manager. Its shape is `postgresql://postgres:<encoded-password>@db.<expected-ref>.supabase.co:5432/postgres?sslmode=verify-full`. Set up the system trust or the project CA according to the Supabase dashboard guidance. Use separate, limited-purpose read credentials for schema inspection where supported by the inspection tools.

Run these from a trusted checkout, replacing `staging` with `production` only when authorized to inspect production:

```sh
node scripts/hosted-migrations.mjs staging history
node scripts/hosted-migrations.mjs staging preview
node scripts/hosted-migrations.mjs staging drift
```

The first command compares migration versions. The second previews pending migrations without applying them. The last compares schemas using a local Docker shadow DB. Review expected platform-managed differences separately. Pending migrations can also appear in a schema comparison. Keep history and schema output private. Reconcile drift in a reviewed migration only after confirming its source. Do not use the remembered linked project as a target, repair hosted history casually, or use hosted reset or seed. The last documented staging run covered only part of the current migration chain. Current hosted history and schema parity need fresh inspection against the independently identified hosted projects.
