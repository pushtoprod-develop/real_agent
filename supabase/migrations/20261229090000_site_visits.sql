-- Site visits.
--
-- A visit is scheduled while it has no outcome. Moving one records the old slot
-- as rescheduled and books a new row, so the history stays. Dates and times are
-- India calendar values.
create table public.site_visits (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  customer_id uuid not null,
  property_id uuid not null,
  visit_date date not null,
  visit_time time not null,
  agent_id uuid,
  outcome text check (outcome in
    ('INTERESTED', 'NOT_INTERESTED', 'RESCHEDULED', 'CANCELLED', 'NO_SHOW')),
  outcome_note text not null default '' check (length(outcome_note) <= 1000),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  recorded_at timestamptz,
  recorded_by uuid references auth.users(id) on delete set null,
  check ((outcome is null) = (recorded_at is null)),
  foreign key (customer_id, agency_id)
    references public.customers(id, agency_id) on delete cascade,
  foreign key (property_id, agency_id)
    references public.properties(id, agency_id) on delete cascade,
  -- Removing the agent from the agency leaves the visit, unassigned.
  foreign key (agency_id, agent_id)
    references public.agency_members(agency_id, user_id)
    on delete set null (agent_id)
);
create index site_visits_customer_idx on public.site_visits(customer_id, agency_id);
create index site_visits_property_idx on public.site_visits(property_id, agency_id);
create index site_visits_agency_date_idx on public.site_visits(agency_id, visit_date);
create index site_visits_agent_idx on public.site_visits(agency_id, agent_id);
create index site_visits_created_by_idx on public.site_visits(created_by);
create index site_visits_recorded_by_idx on public.site_visits(recorded_by);

alter table public.site_visits enable row level security;
create policy site_visits_member_read on public.site_visits
  for select to authenticated using (private.is_member(agency_id));
revoke all on public.site_visits from public, anon, authenticated, service_role;
-- Rows are written only by the functions below.
grant select on public.site_visits to authenticated, service_role;

create function public.book_site_visit(
  target_customer uuid,
  target_property uuid,
  visit_on date,
  visit_at time,
  agent uuid default null
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  agency uuid := private.lock_active_customer(target_customer);
  saved uuid;
begin
  if not exists (
    select 1 from public.properties p
    where p.id = target_property and p.agency_id = agency
      and p.data->>'archivedAt' is null
  ) then
    raise exception 'Property not available' using errcode = 'P0002';
  end if;
  insert into public.site_visits(
    agency_id, customer_id, property_id, visit_date, visit_time, agent_id, created_by)
  values (agency, target_customer, target_property, visit_on, visit_at, agent,
    (select auth.uid()))
  returning id into saved;
  return saved;
end $$;
revoke all on function public.book_site_visit(uuid, uuid, date, time, uuid)
  from public, anon;
grant execute on function public.book_site_visit(uuid, uuid, date, time, uuid)
  to authenticated;

-- Closes a scheduled visit. For a rescheduled one the new slot is booked in the
-- same transaction.
create function public.record_site_visit(
  target_visit uuid,
  result text,
  details text default '',
  new_on date default null,
  new_at time default null,
  new_agent uuid default null
) returns void
language plpgsql security definer set search_path = ''
as $$
declare visit public.site_visits%rowtype;
begin
  select * into visit from public.site_visits v
  where v.id = target_visit and private.is_member(v.agency_id);
  if not found then
    raise exception 'Visit not found' using errcode = 'P0002';
  end if;
  perform private.lock_active_customer(visit.customer_id);
  if result = 'RESCHEDULED' and (new_on is null or new_at is null) then
    raise exception 'A new date and time are required' using errcode = '22023';
  end if;
  if result is null then
    raise exception 'An outcome is required' using errcode = '22023';
  end if;
  update public.site_visits v
  set outcome = result, outcome_note = btrim(coalesce(details, '')),
    recorded_at = now(), recorded_by = (select auth.uid())
  where v.id = target_visit and v.outcome is null;
  if not found then
    raise exception 'Visit already recorded' using errcode = 'P0002';
  end if;
  if result = 'RESCHEDULED' then
    insert into public.site_visits(
      agency_id, customer_id, property_id, visit_date, visit_time, agent_id, created_by)
    values (visit.agency_id, visit.customer_id, visit.property_id, new_on, new_at,
      new_agent, (select auth.uid()));
  end if;
end $$;
revoke all on function public.record_site_visit(uuid, text, text, date, time, uuid)
  from public, anon;
grant execute on function public.record_site_visit(uuid, text, text, date, time, uuid)
  to authenticated;
