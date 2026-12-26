-- Log of sensitive bulk actions (data export, import, invitation emails) with an
-- hourly limit per agency. Holds who, what and when; never customer data.
-- An event means the attempt was allowed, not that it finished.
create table public.security_events (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  actor uuid references auth.users(id) on delete set null,
  action text not null check (action in ('EXPORT', 'IMPORT', 'INVITE')),
  created_at timestamptz not null default now()
);
create index security_events_agency_action_idx
  on public.security_events(agency_id, action, created_at desc);
create index security_events_actor_idx on public.security_events(actor);

alter table public.security_events enable row level security;
revoke all on public.security_events from public, anon, authenticated, service_role;
-- Rows are written only by the function below.
grant select on public.security_events to service_role;

create function public.record_security_event(actor uuid, agency uuid, event_action text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  hourly_limit integer;
begin
  if actor is null or not exists (
    select 1 from public.agency_members m
    where m.user_id = record_security_event.actor
      and m.agency_id = agency and m.role = 'ADMIN'
  ) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  hourly_limit := case event_action
    when 'EXPORT' then 5
    when 'IMPORT' then 20
    when 'INVITE' then 20
  end;
  if hourly_limit is null then
    raise exception 'Invalid action' using errcode = '22023';
  end if;
  -- Serialise per agency and action so parallel requests cannot pass the limit.
  perform pg_advisory_xact_lock(
    hashtextextended('security_event:' || agency::text || ':' || event_action, 0));
  if (
    select count(*) from public.security_events e
    where e.agency_id = agency and e.action = event_action
      and e.created_at > now() - interval '1 hour'
  ) >= hourly_limit then
    raise exception 'Hourly limit reached' using errcode = 'PT429';
  end if;
  insert into public.security_events(agency_id, actor, action)
  values (agency, record_security_event.actor, event_action);
end $$;
revoke all on function public.record_security_event(uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.record_security_event(uuid, uuid, text) to service_role;
