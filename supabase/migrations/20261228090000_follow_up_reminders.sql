-- Customer follow-up reminders.
--
-- A customer has at most one open follow-up (the "next" one). Completed rows are
-- the history. Dates are calendar dates in India; the app decides what "today"
-- means, so they carry no time zone.
create table public.follow_ups (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  customer_id uuid not null,
  due_date date not null,
  due_time time,
  note text not null default '' check (length(note) <= 500),
  assignee_id uuid,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  completed_by uuid references auth.users(id) on delete set null,
  result text check (length(result) <= 1000),
  check ((completed_at is null) = (result is null)),
  foreign key (customer_id, agency_id)
    references public.customers(id, agency_id) on delete cascade,
  -- The assignee belongs to the same agency. Removing the agent from the agency
  -- leaves the follow-up in place, unassigned.
  foreign key (agency_id, assignee_id)
    references public.agency_members(agency_id, user_id)
    on delete set null (assignee_id)
);
create unique index follow_ups_one_open
  on public.follow_ups(customer_id) where completed_at is null;
create index follow_ups_customer_idx on public.follow_ups(customer_id, agency_id);
create index follow_ups_agency_due_idx on public.follow_ups(agency_id, due_date);
create index follow_ups_assignee_idx on public.follow_ups(agency_id, assignee_id);
create index follow_ups_created_by_idx on public.follow_ups(created_by);
create index follow_ups_completed_by_idx on public.follow_ups(completed_by);

alter table public.follow_ups enable row level security;
create policy follow_ups_member_read on public.follow_ups
  for select to authenticated using (private.is_member(agency_id));
revoke all on public.follow_ups from public, anon, authenticated, service_role;
-- Rows are written only by the functions below.
grant select on public.follow_ups to authenticated, service_role;

-- The caller's agency, after locking an active customer of that agency.
create function private.lock_active_customer(target_customer uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare agency uuid; archived_at text;
begin
  select m.agency_id into agency from public.agency_members m
  where m.user_id = (select auth.uid());
  if agency is null then
    raise exception 'Agency membership required' using errcode = '42501';
  end if;
  select c.data->>'archivedAt' into archived_at from public.customers c
  where c.id = target_customer and c.agency_id = agency for update;
  if not found then
    raise exception 'Customer not found' using errcode = 'P0002';
  end if;
  if archived_at is not null then
    raise exception 'Restore this customer first' using errcode = '23514';
  end if;
  return agency;
end $$;
revoke all on function private.lock_active_customer(uuid)
  from public, anon, authenticated, service_role;

-- Adds the next follow-up, or moves and edits the open one named by `existing`.
create function public.save_follow_up(
  target_customer uuid,
  due_on date,
  due_at time default null,
  details text default '',
  assignee uuid default null,
  existing uuid default null
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  agency uuid := private.lock_active_customer(target_customer);
  saved uuid;
begin
  if existing is null then
    insert into public.follow_ups(
      agency_id, customer_id, due_date, due_time, note, assignee_id, created_by)
    values (agency, target_customer, due_on, due_at, btrim(coalesce(details, '')),
      assignee, (select auth.uid()))
    returning id into saved;
  else
    update public.follow_ups f
    set due_date = due_on, due_time = due_at,
      note = btrim(coalesce(details, '')), assignee_id = assignee, updated_at = now()
    where f.id = existing and f.customer_id = target_customer
      and f.agency_id = agency and f.completed_at is null
    returning f.id into saved;
    if saved is null then
      raise exception 'Follow-up not found' using errcode = 'P0002';
    end if;
  end if;
  return saved;
end $$;
revoke all on function public.save_follow_up(uuid, date, time, text, uuid, uuid)
  from public, anon;
grant execute on function public.save_follow_up(uuid, date, time, text, uuid, uuid)
  to authenticated;

-- Marks the open follow-up done and, optionally, sets the next one. Both happen
-- or neither does.
create function public.complete_follow_up(
  target_follow_up uuid,
  outcome text,
  next_on date default null,
  next_at time default null,
  next_details text default '',
  next_assignee uuid default null
) returns void
language plpgsql security definer set search_path = ''
as $$
declare customer uuid; agency uuid;
begin
  if length(btrim(coalesce(outcome, ''))) = 0 then
    raise exception 'A result is required' using errcode = '22023';
  end if;
  select f.customer_id into customer from public.follow_ups f
  where f.id = target_follow_up and private.is_member(f.agency_id);
  if not found then
    raise exception 'Follow-up not found' using errcode = 'P0002';
  end if;
  agency := private.lock_active_customer(customer);
  update public.follow_ups f
  set completed_at = now(), completed_by = (select auth.uid()),
    result = btrim(outcome), updated_at = now()
  where f.id = target_follow_up and f.agency_id = agency and f.completed_at is null;
  if not found then
    raise exception 'Follow-up already completed' using errcode = 'P0002';
  end if;
  if next_on is not null then
    perform public.save_follow_up(
      customer, next_on, next_at, next_details, next_assignee);
  end if;
end $$;
revoke all on function public.complete_follow_up(uuid, text, date, time, text, uuid)
  from public, anon;
grant execute on function public.complete_follow_up(uuid, text, date, time, text, uuid)
  to authenticated;
