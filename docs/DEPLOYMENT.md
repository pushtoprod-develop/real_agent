# Deployment

Production is the only hosted environment. Local development uses the Supabase CLI stack. Configure the host and Supabase using [Environment setup](ENVIRONMENT_SETUP.md). Build each release with the production variables because Next embeds the public variables at build time.

## GitHub environment

Create a `production` environment restricted to `main`. Protect `main` with required CI and PR review, require environment reviewers, prevent self-approval where supported, and keep environment secrets unavailable to pull requests. Set the `HOSTED_DATABASE_URL` secret to the direct TLS connection, and the `SUPABASE_PROJECT_REF` and `APP_URL` variables. Confirm the runner can reach the direct database over IPv6 and verify TLS with the recognised CA. Leave `PRODUCTION_RELEASE_ENABLED` unset until the maintainer has approved the setup.

## Release checklist

1. Complete local checks and merge the reviewed PR into `main`. Require CI success for the release commit.
2. Review the backup age, retention and recovery evidence, including Storage objects. Record it in the release ticket. Review SQL for backward compatibility with the running version.
3. Dispatch **Hosted release** on `main` with `preview`. Review the migration history, pending SQL and schema drift.
4. Dispatch `apply` for the exact reviewed commit, supplying the backup evidence reference. The protected environment requires a reviewer, CI reruns, and runs are serialised.
5. After migrations finish, deploy that commit to production. Dispatch `smoke` against the canonical origin and verify login and that anonymous requests for the import template are refused. Use an approved synthetic account for authenticated checks, including sending an agent invitation.
6. Watch application and database errors. Roll back application code only when the schema is compatible. Handle schema recovery through a reviewed recovery plan.
