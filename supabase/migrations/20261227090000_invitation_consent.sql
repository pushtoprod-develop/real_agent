-- Invitations need consent, and one agency can no longer block another.
--
-- Before: an address could hold one open invitation across all agencies, and
-- the invited person was joined automatically at sign-in. Any agency could
-- therefore reserve an address and pull its owner in without asking.
-- Now: every agency can invite an address, and the person chooses.

drop index public.agency_invitations_pending_email;
create unique index agency_invitations_pending_agency_email
  on public.agency_invitations(agency_id, email) where status = 'PENDING';
create index agency_invitations_email_idx
  on public.agency_invitations(email) where status = 'PENDING';

alter table public.agency_invitations drop constraint agency_invitations_status_check;
alter table public.agency_invitations add constraint agency_invitations_status_check
  check (status in ('PENDING', 'ACCEPTED', 'REVOKED', 'DECLINED'));

create or replace function public.invite_agent(invitee_email text) returns uuid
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
    on conflict (agency_id, email) where status = 'PENDING' do nothing
    returning id into invitation;
  if invitation is null then
    select i.id into invitation from public.agency_invitations i
    where i.agency_id = agency and i.email = mail and i.status = 'PENDING';
  end if;
  return invitation;
end $$;

-- The caller's verified address, or null. Only used by the functions below.
create function private.verified_email() returns text
language sql stable security definer set search_path = ''
as $$
  select lower(btrim(u.email)) from auth.users u
  where u.id = (select auth.uid()) and u.email_confirmed_at is not null
$$;
revoke all on function private.verified_email() from public, anon, authenticated, service_role;

-- Open invitations for the caller, with enough detail to recognise the sender.
create function public.list_my_invitations() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if exists (select 1 from public.agency_members where user_id = uid) then return '[]'::jsonb; end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', i.id, 'agencyName', a.name, 'invitedBy', u.email) order by i.created_at), '[]'::jsonb)
    from public.agency_invitations i
    join public.agencies a on a.id = i.agency_id
    join auth.users u on u.id = i.invited_by
    where i.status = 'PENDING' and i.email = private.verified_email());
end $$;
revoke all on function public.list_my_invitations() from public, anon;
grant execute on function public.list_my_invitations() to authenticated;

-- Joining now names one invitation. The automatic version is removed.
drop function public.accept_agency_invitation();
create function public.accept_agency_invitation(target_invitation uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); invitation public.agency_invitations%rowtype;
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if exists (select 1 from public.agency_members where user_id = uid) then
    raise exception 'already_member' using errcode = '23505';
  end if;
  select * into invitation from public.agency_invitations i
  where i.id = target_invitation and i.status = 'PENDING' and i.email = private.verified_email()
  for update;
  if not found then raise exception 'Invitation not found' using errcode = 'P0002'; end if;
  insert into public.agency_members(agency_id, user_id, role)
    values (invitation.agency_id, uid, 'AGENT');
  update public.agency_invitations
    set status = 'ACCEPTED', accepted_by = uid, accepted_at = now()
    where id = invitation.id;
  insert into public.profiles(user_id, agency_id) values (uid, invitation.agency_id)
    on conflict (user_id) do nothing;
  return invitation.agency_id;
end $$;
revoke all on function public.accept_agency_invitation(uuid) from public, anon;
grant execute on function public.accept_agency_invitation(uuid) to authenticated;

create function public.decline_agency_invitation(target_invitation uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.agency_invitations i set status = 'DECLINED'
  where i.id = target_invitation and i.status = 'PENDING' and i.email = private.verified_email();
  if not found then raise exception 'Invitation not found' using errcode = 'P0002'; end if;
end $$;
revoke all on function public.decline_agency_invitation(uuid) from public, anon;
grant execute on function public.decline_agency_invitation(uuid) to authenticated;
