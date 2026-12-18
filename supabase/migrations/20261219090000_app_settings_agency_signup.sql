-- Per-deployment settings. A single row; only the service role may change it.
create table public.app_settings (
  singleton boolean primary key default true check (singleton),
  agency_signup_open boolean not null default true
);
insert into public.app_settings(singleton) values (true);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from public, anon, authenticated;
grant select, insert, update, delete on public.app_settings to service_role;

-- Same body as before, plus a check that agency sign-up is open, so the rule
-- also holds when the RPC is called directly.
create or replace function public.create_agency(agency_name text, admin_display_name text default '')
returns uuid language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); agency uuid;
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not coalesce((select agency_signup_open from public.app_settings), true) then
    raise exception 'Agency sign-up is closed' using errcode = '42501';
  end if;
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
