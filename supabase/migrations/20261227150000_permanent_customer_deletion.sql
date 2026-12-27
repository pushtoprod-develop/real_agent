-- Permanent customer deletion by the agency admin.
--
-- The record of a deletion holds the agency, who deleted and when. It holds
-- nothing about the customer, not even the old id.
create table public.customer_deletions (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  deleted_by uuid references auth.users(id) on delete set null,
  deleted_at timestamptz not null default now()
);
create index customer_deletions_agency_idx
  on public.customer_deletions(agency_id, deleted_at desc);
create index customer_deletions_actor_idx on public.customer_deletions(deleted_by);

alter table public.customer_deletions enable row level security;
create policy customer_deletions_admin_read on public.customer_deletions
  for select to authenticated using (private.is_admin(agency_id));
revoke all on public.customer_deletions from public, anon, authenticated, service_role;
-- Rows are written only by the function below.
grant select on public.customer_deletions to authenticated, service_role;

-- The admin check, the archived check and every delete run in the caller's
-- single transaction: if any step fails, nothing is deleted. Tables added later
-- that hold customer data must reference customers with "on delete cascade".
create function public.delete_customer_permanently(target_customer uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  agency uuid;
  archived_at text;
begin
  select m.agency_id into agency from public.agency_members m
  where m.user_id = uid and m.role = 'ADMIN';
  if agency is null then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  select c.data->>'archivedAt' into archived_at from public.customers c
  where c.id = target_customer and c.agency_id = agency for update;
  if not found then
    raise exception 'Customer not found' using errcode = 'P0002';
  end if;
  if archived_at is null then
    raise exception 'Archive this customer before deleting' using errcode = '23514';
  end if;
  delete from public.shortlists s
  where s.customer_id = target_customer and s.agency_id = agency;
  delete from public.customer_requirements r
  where r.customer_id = target_customer and r.agency_id = agency;
  delete from public.customers c
  where c.id = target_customer and c.agency_id = agency;
  insert into public.customer_deletions(agency_id, deleted_by) values (agency, uid);
end $$;
revoke all on function public.delete_customer_permanently(uuid) from public, anon;
grant execute on function public.delete_customer_permanently(uuid) to authenticated;
