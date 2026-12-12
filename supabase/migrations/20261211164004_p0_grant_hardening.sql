-- Restrict table-level privileges for the profile, image metadata and shortlist
-- tables. RLS policies remain the tenant boundary; grants define the API surface.
revoke all on table public.profiles, public.property_images, public.shortlists
  from public, anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;
grant select on table public.property_images, public.shortlists to authenticated;
