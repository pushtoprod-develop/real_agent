# Security verification record

## Scope

This record covers the linked Supabase project and the application code as of 11
December 2026. It intentionally distinguishes schema review from real-JWT and
physical-device verification.

## Controls reviewed

- RLS is enabled on agencies, memberships, subscriptions, billing requests,
  properties, customers, requirements, profiles, property images and shortlists.
- Table grants are explicit: anonymous clients have no profile/image/shortlist
  table privileges; authenticated clients can read tenant image/shortlist metadata,
  update only their own profile through its RLS policy, and cannot directly write
  image metadata or shortlist rows.
- Tenant predicates use membership plus the agency ID. Composite foreign keys stop
  cross-agency property/customer relationships.
- Business writes use service-only transactional RPCs with an authenticated actor
  and subscription check. Shortlist writes now use `mutate_shortlist`; Storage image
  writes are preceded by `assert_workspace_mutation` and Storage policies also call
  `private.can_mutate`.
- Normal reads now stop after the grace window (except owner export). Export uses a
  server-only secret client only after an authenticated owner and non-suspended
  agency check, with explicit agency filters.
- Security-definer functions set an empty search path. Internal private helpers and
  the platform `rls_auto_enable` function no longer have public/anon/service-role
  execution grants.
- Property images remain in a private bucket and are exposed only through expiring
  signed URLs. Possession of an already-issued signed URL is bearer access until it
  expires; it does not re-check agency membership.

## Advisor findings (12 December 2026)

The hosted Security Advisor currently reports:

- four informational RLS-enabled-without-policy findings for intentional
  deny-by-default audit/admin tables;
- ten authenticated SECURITY DEFINER RPC warnings for documented application
  entry points; and
- one warning that leaked-password protection is disabled.

Remaining warnings are intentional or operational, except leaked-password
protection, which remains a launch blocker:

1. Authenticated execution of the documented application RPC entry points is
   required by the application and each validates
   identity/ownership/membership. Review these functions whenever arguments or
   side effects change.
2. Leaked-password protection is disabled in Supabase Auth. This is a launch action:
   enable it in Authentication settings and re-run the advisor.
3. Two audit tables have RLS with no client policies. This is intentional deny-by-
   default service/admin data, not an anonymous data leak.
4. Performance advisor reports informational unindexed foreign keys; review with
   production-like data before scaling.

## Not yet verified

Two current JWT sessions, direct cross-agency Storage signed-URL attempts, expired
subscription boundaries, real email links, backup restoration, shared rate limits
and physical-device tests require controlled credentials or external environments.
They must not be represented as passed based on unit tests or UI navigation.

See [RELEASE_CANDIDATE_RC1.md](RELEASE_CANDIDATE_RC1.md) for the current go/no-go
recommendation and evidence matrix.
