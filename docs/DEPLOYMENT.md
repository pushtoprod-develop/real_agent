# Deployment

Configure Vercel and Supabase using [Environment setup](ENVIRONMENT_SETUP.md). Git-triggered Vercel releases are disabled in this repository. Confirm the setting is effective before connecting the project or using any external deploy hook. Build each release in its intended Vercel environment because Next embeds the public variables at build time. Build Production independently from Preview. [Vercel Git configuration](https://vercel.com/docs/project-configuration/git-configuration)

## GitHub environments

Create `staging` and `production`, restrict them to `develop` and `main` respectively, and protect both branches with required CI and PR review. Require production environment reviewers, prevent self-approval where supported, and keep environment secrets unavailable to pull requests. Set each environment's `HOSTED_DATABASE_URL` secret to its own direct TLS connection. Set both project reference variables and the matching `APP_URL` variable. For protected previews add a staging-only `VERCEL_AUTOMATION_BYPASS_SECRET` where supported. Confirm the runner can reach the direct DB over IPv6 and verify TLS with the recognized CA. Leave `PRODUCTION_RELEASE_ENABLED` unset until the maintainer has approved the setup.

## Staging

1. Complete local checks and merge the feature PR into `develop`.
2. Dispatch **Hosted release** on `develop` with `staging / preview`. Review the migration history, SQL and drift.
3. Dispatch `staging / apply` for the reviewed commit SHA. After migrations succeed, manually deploy that exact commit to **Preview** and assign the stable staging origin.
4. Dispatch `staging / smoke`. Verify the candidate commit in Vercel and follow the Auth, Storage and current-JWT checks in [Staging verification](SUPABASE_STAGING.md). Exercise agency isolation, property/customer writes, shortlists, subscription states, export and a fictional manual payment. Record results before promoting the code.

## Production release checklist

1. Approve the production release after staging verification. Merge the reviewed changes to `main`. Require CI success for the release commit.
2. Review the backup age, retention, recovery objectives and isolated restore evidence, including Storage objects. Record the evidence in the release ticket. Review SQL for backward compatibility with the running version.
3. Dispatch `production / preview` on `main`. Verify the production project reference and review pending migrations and schema drift. If the target or pending SQL differs from what was reviewed, resolve that before proceeding.
4. Dispatch `production / apply` for the exact reviewed commit, supplying the backup evidence reference. The protected GitHub environment requires a reviewer, CI reruns, and production runs are serialized. Keep manual database operators coordinated with that migration window.
5. After migrations finish, manually deploy that commit to **Production**, using its production variables. Verify the Vercel deployment commit. Dispatch `production / smoke` against the canonical origin and verify login, pricing and anonymous export denial. Use an approved synthetic account for any authenticated production checks.
6. Watch application and database errors. If needed, roll back application code only when the schema is compatible. Handle schema recovery through the reviewed recovery plan in [Backup and recovery](BACKUP_RECOVERY.md).
