# Backup and recovery runbook

Recovery is a launch gate and is not verified by the application test suite.

Before paid onboarding, an authorised project owner must record:

1. Supabase plan, database backup/PITR frequency, retention and recovery point/time
   objectives.
2. A restore into a separate isolated Supabase project; never restore over the live
   project. Keep the target project ID and operator/time in the evidence record.
3. Row checks for agencies, memberships, profiles, properties, customers,
   requirements, shortlists, subscriptions and billing history.
4. RLS, function grants, Storage bucket privacy and Storage object checks after the
   restore. Database backups alone do not prove that private image objects were
   recovered; verify representative object download through a fresh signed URL.
5. Auth recovery considerations, including users, confirmation state and password
   reset behavior. Do not copy production secrets into test logs.
6. A documented rollback/cleanup of the isolated restore project.

Current status as of 12 December 2026: **BLOCKED / NOT VERIFIED**. No restore has
been run through the available tools in this audit, and the project
plan/permissions for object recovery are not recorded. Do not onboard paid
agencies until this rehearsal is complete.

The missing evidence is an operational task for the authorised Supabase project
owner; it cannot be proven by the application build or unit-test suite.
