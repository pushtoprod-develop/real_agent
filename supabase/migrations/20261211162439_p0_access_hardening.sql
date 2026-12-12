-- P0 access hardening: enforce subscription windows for all workspace mutations,
-- keep export available after the read window, and remove public execution from
-- internal security-definer helpers.

create or replace function private.can_read(target uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.is_member(target) and exists (
    select 1
    from public.subscriptions s
    where s.agency_id = target
      and s.status <> 'SUSPENDED'
      and (
        (s.status = 'TRIALING' and now() < s.grace_period_ends_at)
        or (s.status in ('ACTIVE', 'CANCELLED') and now() < coalesce(s.current_period_end, now()))
        or (s.status in ('PAST_DUE', 'EXPIRED') and now() < s.grace_period_ends_at)
      )
  )
$$;

-- Internal helpers are called by policies and security-definer RPCs. They are
-- not an API surface and must not be executable by anon or service_role.
revoke all on function private.is_member(uuid), private.is_owner(uuid),
  private.can_mutate(uuid), private.can_read(uuid),
  private.assert_writer(uuid, uuid)
  from public, anon, service_role;
grant execute on function private.is_member(uuid), private.is_owner(uuid),
  private.can_mutate(uuid), private.can_read(uuid)
  to authenticated;

-- The platform event-trigger function is not a PostgREST RPC. Remove default
-- PUBLIC execution without disabling the event trigger itself.
revoke all on function public.rls_auto_enable() from public, anon, authenticated, service_role;

drop policy if exists profiles_self on public.profiles;
create policy profiles_self on public.profiles
  for all to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.agency_members m
      where m.user_id = (select auth.uid()) and m.agency_id = profiles.agency_id
    )
  )
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.agency_members m
      where m.user_id = (select auth.uid()) and m.agency_id = profiles.agency_id
    )
  );

drop policy if exists images_member_read on public.property_images;
create policy images_member_read on public.property_images
  for select to authenticated using (private.can_read(agency_id));

drop policy if exists shortlists_member_read on public.shortlists;
create policy shortlists_member_read on public.shortlists
  for select to authenticated using (private.can_read(agency_id));

drop policy if exists property_images_read on storage.objects;
create policy property_images_read on storage.objects
  for select to authenticated using (
    bucket_id = 'property-images'
    and private.can_read((storage.foldername(name))[1]::uuid)
  );

drop policy if exists property_images_insert on storage.objects;
create policy property_images_insert on storage.objects
  for insert to authenticated with check (
    bucket_id = 'property-images'
    and private.can_mutate((storage.foldername(name))[1]::uuid)
  );

drop policy if exists property_images_delete on storage.objects;
create policy property_images_delete on storage.objects
  for delete to authenticated using (
    bucket_id = 'property-images'
    and private.can_mutate((storage.foldername(name))[1]::uuid)
  );

-- All shortlist writes pass through the authenticated identity and the same
-- database-level mutation gate used by property/customer writes.
create or replace function public.mutate_shortlist(
  target_customer uuid,
  target_property uuid default null,
  operation text default 'add'
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  agency uuid;
begin
  select m.agency_id into agency
  from public.agency_members m
  where m.user_id = actor;
  if agency is null or not private.can_mutate(agency) then
    raise exception 'Subscription does not allow this change' using errcode = '42501';
  end if;
  if operation not in ('add', 'remove', 'clear') then
    raise exception 'Invalid shortlist operation' using errcode = '22023';
  end if;
  if operation <> 'clear' and target_property is null then
    raise exception 'A property is required' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.customers c
    where c.id = target_customer and c.agency_id = agency
  ) then
    raise exception 'Customer access denied' using errcode = '42501';
  end if;
  if operation <> 'clear' and not exists (
    select 1 from public.properties p
    where p.id = target_property and p.agency_id = agency
  ) then
    raise exception 'Property access denied' using errcode = '42501';
  end if;
  if operation = 'add' then
    insert into public.shortlists(customer_id, property_id, agency_id, created_by)
      values (target_customer, target_property, agency, actor)
      on conflict (customer_id, property_id) do nothing;
  elsif operation = 'remove' then
    delete from public.shortlists
    where customer_id = target_customer and property_id = target_property and agency_id = agency;
  else
    delete from public.shortlists
    where customer_id = target_customer and agency_id = agency;
  end if;
end;
$$;
revoke all on function public.mutate_shortlist(uuid, uuid, text) from public, anon;
grant execute on function public.mutate_shortlist(uuid, uuid, text) to authenticated;

-- Server actions use this check before service-role Storage operations. The
-- service key is never allowed to become a subscription-policy bypass.
create or replace function public.assert_workspace_mutation() returns void
language plpgsql security definer set search_path = ''
as $$
declare agency uuid;
begin
  select m.agency_id into agency
  from public.agency_members m
  where m.user_id = (select auth.uid());
  if agency is null or not private.can_mutate(agency) then
    raise exception 'Subscription does not allow this change' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.assert_workspace_mutation() from public, anon;
grant execute on function public.assert_workspace_mutation() to authenticated;
