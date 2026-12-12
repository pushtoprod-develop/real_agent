grant select, insert, update on table public.profiles to authenticated;
drop policy if exists profiles_self on public.profiles;
create policy profiles_self on public.profiles
  for all to authenticated
  using (user_id = auth.uid() and exists (select 1 from public.agency_members m where m.user_id = auth.uid() and m.agency_id = profiles.agency_id))
  with check (user_id = auth.uid() and exists (select 1 from public.agency_members m where m.user_id = auth.uid() and m.agency_id = profiles.agency_id));
