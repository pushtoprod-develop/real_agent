-- Remove billing and subscription gating. Every member of an agency has full
-- access to every feature. Agency admins invite agents by email.

-- Workspace access depends on membership only.
drop policy if exists property_read on public.properties;
drop policy if exists customer_read on public.customers;
drop policy if exists requirement_read on public.customer_requirements;
drop policy if exists images_member_read on public.property_images;
drop policy if exists shortlists_member_read on public.shortlists;
drop policy if exists leads_read on public.leads;
drop policy if exists property_images_read on storage.objects;
drop policy if exists property_images_insert on storage.objects;
drop policy if exists property_images_delete on storage.objects;

create policy property_read on public.properties
  for select to authenticated using (private.is_member(agency_id));
create policy customer_read on public.customers
  for select to authenticated using (private.is_member(agency_id));
create policy requirement_read on public.customer_requirements
  for select to authenticated using (private.is_member(agency_id));
create policy images_member_read on public.property_images
  for select to authenticated using (private.is_member(agency_id));
create policy shortlists_member_read on public.shortlists
  for select to authenticated using (private.is_member(agency_id));
create policy leads_read on public.leads
  for select to authenticated using (private.is_member(agency_id));
create policy property_images_read on storage.objects
  for select to authenticated using (
    bucket_id = 'property-images'
    and private.is_member((storage.foldername(name))[1]::uuid)
  );
create policy property_images_insert on storage.objects
  for insert to authenticated with check (
    bucket_id = 'property-images'
    and private.is_member((storage.foldername(name))[1]::uuid)
  );
create policy property_images_delete on storage.objects
  for delete to authenticated using (
    bucket_id = 'property-images'
    and private.is_member((storage.foldername(name))[1]::uuid)
  );

-- Service-only writers keep the membership check without a subscription window.
create or replace function private.assert_writer(actor uuid, agency uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if actor is null or not exists (
    select 1 from public.agency_members m where m.user_id = actor and m.agency_id = agency
  ) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
end $$;
revoke all on function private.assert_writer(uuid, uuid) from public, anon, authenticated, service_role;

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
  select m.agency_id into agency from public.agency_members m where m.user_id = actor;
  if agency is null then
    raise exception 'Agency membership required' using errcode = '42501';
  end if;
  if operation not in ('add', 'remove', 'clear') then
    raise exception 'Invalid shortlist operation' using errcode = '22023';
  end if;
  if operation <> 'clear' and target_property is null then
    raise exception 'A property is required' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.customers c where c.id = target_customer and c.agency_id = agency
  ) then
    raise exception 'Customer access denied' using errcode = '42501';
  end if;
  if operation <> 'clear' and not exists (
    select 1 from public.properties p where p.id = target_property and p.agency_id = agency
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
    delete from public.shortlists where customer_id = target_customer and agency_id = agency;
  end if;
end;
$$;

-- Billing, plan and admin functions. Matched by name so every overload is removed.
do $$
declare fn record;
begin
  for fn in
    select p.oid::regprocedure as signature
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'public' and p.proname in (
        'request_billing', 'create_agency', 'save_customer_record',
        'assert_workspace_mutation', 'admin_list_billing_requests',
        'admin_verify_manual_payment', 'admin_reject_billing_request',
        'admin_set_subscription_state', 'admin_get_billing_request'))
      or (n.nspname = 'private' and p.proname in (
        'can_mutate', 'can_read', 'is_owner', 'is_platform_admin'))
  loop
    execute 'drop function ' || fn.signature::text || ' cascade';
  end loop;
end $$;

drop table if exists public.manual_payments, public.billing_requests,
  public.subscription_events, public.founding_customer_allocations,
  public.subscriptions, public.plan_entitlements, public.plan_prices,
  public.subscription_plans, public.platform_admins cascade;

-- Roles: ADMIN creates the agency and manages the team, AGENT uses the workspace.
alter table public.agency_members drop constraint if exists agency_members_role_check;
update public.agency_members set role = 'ADMIN' where role = 'OWNER';
alter table public.agency_members
  add constraint agency_members_role_check check (role in ('ADMIN', 'AGENT'));

create function private.is_admin(target uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.agency_members
    where agency_id = target and user_id = (select auth.uid()) and role = 'ADMIN'
  )
$$;
revoke all on function private.is_admin(uuid) from public, anon, service_role;
grant execute on function private.is_admin(uuid) to authenticated;

create table public.agency_invitations (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and length(email) between 3 and 254),
  invited_by uuid not null references auth.users(id) on delete restrict,
  status text not null default 'PENDING' check (status in ('PENDING', 'ACCEPTED', 'REVOKED')),
  created_at timestamptz not null default now(),
  accepted_by uuid references auth.users(id) on delete set null,
  accepted_at timestamptz,
  check ((status = 'ACCEPTED') = (accepted_at is not null))
);
-- An address can have one open invitation, so acceptance is never ambiguous.
create unique index agency_invitations_pending_email
  on public.agency_invitations(email) where status = 'PENDING';
create index agency_invitations_agency_idx on public.agency_invitations(agency_id);
alter table public.agency_invitations enable row level security;
create policy invitations_admin_read on public.agency_invitations
  for select to authenticated using (private.is_admin(agency_id));
revoke all on public.agency_invitations from public, anon, authenticated;
grant select on public.agency_invitations to authenticated;

-- A signed-in user without an agency creates one and becomes its admin.
create function public.create_agency(agency_name text, admin_display_name text default '')
returns uuid language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); agency uuid;
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if length(btrim(agency_name)) not between 1 and 120
    or length(btrim(coalesce(admin_display_name, ''))) > 120 then
    raise exception 'Invalid agency details' using errcode = '22023';
  end if;
  insert into public.agencies(name) values (btrim(agency_name)) returning id into agency;
  insert into public.agency_members(agency_id, user_id, role) values (agency, uid, 'ADMIN');
  insert into public.profiles(user_id, agency_id, display_name)
    values (uid, agency, btrim(coalesce(admin_display_name, '')))
    on conflict (user_id) do nothing;
  return agency;
end $$;
revoke all on function public.create_agency(text, text) from public, anon;
grant execute on function public.create_agency(text, text) to authenticated;

-- Joins the caller to the agency that invited their verified email address.
-- Returns null when the caller already belongs to an agency or has no invitation.
create function public.accept_agency_invitation() returns uuid
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); mail text; invitation public.agency_invitations%rowtype;
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if exists (select 1 from public.agency_members where user_id = uid) then return null; end if;
  select lower(btrim(u.email)) into mail
  from auth.users u where u.id = uid and u.email_confirmed_at is not null;
  if mail is null then return null; end if;
  select * into invitation from public.agency_invitations
  where email = mail and status = 'PENDING' for update;
  if not found then return null; end if;
  insert into public.agency_members(agency_id, user_id, role)
    values (invitation.agency_id, uid, 'AGENT');
  update public.agency_invitations
    set status = 'ACCEPTED', accepted_by = uid, accepted_at = now()
    where id = invitation.id;
  insert into public.profiles(user_id, agency_id) values (uid, invitation.agency_id)
    on conflict (user_id) do nothing;
  return invitation.agency_id;
end $$;
revoke all on function public.accept_agency_invitation() from public, anon;
grant execute on function public.accept_agency_invitation() to authenticated;

-- Records an invitation for the caller's agency. The application then sends the
-- Supabase invitation email. Repeating the call for the same address is idempotent.
create function public.invite_agent(invitee_email text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  agency uuid;
  mail text := lower(btrim(coalesce(invitee_email, '')));
  invitation uuid;
begin
  select m.agency_id into agency from public.agency_members m
  where m.user_id = uid and m.role = 'ADMIN';
  if agency is null then raise exception 'Admin access required' using errcode = '42501'; end if;
  if length(mail) > 254 or mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Invalid email address' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.agency_members m join auth.users u on u.id = m.user_id
    where lower(u.email) = mail
  ) then
    raise exception 'already_member' using errcode = '23505';
  end if;
  insert into public.agency_invitations(agency_id, email, invited_by)
    values (agency, mail, uid)
    on conflict (email) where status = 'PENDING' do nothing
    returning id into invitation;
  if invitation is null then
    select i.id into invitation from public.agency_invitations i
    where i.email = mail and i.status = 'PENDING' and i.agency_id = agency;
    if invitation is null then raise exception 'invited_elsewhere' using errcode = '23505'; end if;
  end if;
  return invitation;
end $$;
revoke all on function public.invite_agent(text) from public, anon;
grant execute on function public.invite_agent(text) to authenticated;

create function public.revoke_agent_invitation(target_invitation uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.agency_invitations i set status = 'REVOKED'
  where i.id = target_invitation and i.status = 'PENDING' and private.is_admin(i.agency_id);
  if not found then raise exception 'Invitation not found' using errcode = 'P0002'; end if;
end $$;
revoke all on function public.revoke_agent_invitation(uuid) from public, anon;
grant execute on function public.revoke_agent_invitation(uuid) to authenticated;

-- Admins can remove agents, but not admins or themselves.
create function public.remove_agent(target_user uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare agency uuid;
begin
  select m.agency_id into agency from public.agency_members m
  where m.user_id = (select auth.uid()) and m.role = 'ADMIN';
  if agency is null then raise exception 'Admin access required' using errcode = '42501'; end if;
  delete from public.agency_members
  where agency_id = agency and user_id = target_user and role = 'AGENT';
  if not found then raise exception 'Agent not found' using errcode = 'P0002'; end if;
  delete from public.profiles where user_id = target_user and agency_id = agency;
end $$;
revoke all on function public.remove_agent(uuid) from public, anon;
grant execute on function public.remove_agent(uuid) to authenticated;

-- Team roster for any member. Only admins also receive pending invitations.
create function public.list_agency_team() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); agency uuid; actor_role text;
begin
  select m.agency_id, m.role into agency, actor_role
  from public.agency_members m where m.user_id = uid;
  if agency is null then raise exception 'Agency membership required' using errcode = '42501'; end if;
  return jsonb_build_object(
    'role', actor_role,
    'members', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'userId', m.user_id, 'email', u.email, 'displayName', coalesce(p.display_name, ''),
        'role', m.role, 'joinedAt', m.created_at) order by m.created_at), '[]'::jsonb)
      from public.agency_members m
      join auth.users u on u.id = m.user_id
      left join public.profiles p on p.user_id = m.user_id
      where m.agency_id = agency),
    'invitations', case when actor_role = 'ADMIN' then (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', i.id, 'email', i.email, 'invitedAt', i.created_at) order by i.created_at), '[]'::jsonb)
      from public.agency_invitations i where i.agency_id = agency and i.status = 'PENDING')
      else '[]'::jsonb end);
end $$;
revoke all on function public.list_agency_team() from public, anon;
grant execute on function public.list_agency_team() to authenticated;
