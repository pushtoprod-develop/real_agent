-- Allow only one pending billing request for an agency at a time.
-- Existing duplicate pending rows keep their oldest request; newer rows are
-- closed as rejected and recorded in the subscription event ledger.

with ranked as (
  select id,
    row_number() over (partition by agency_id order by created_at asc, id asc) as position
  from public.billing_requests
  where status = 'PENDING'
),
closed as (
  update public.billing_requests br
  set status = 'REJECTED'
  from ranked r
  where br.id = r.id and r.position > 1
  returning br.id, br.agency_id
)
insert into public.subscription_events(
  agency_id, subscription_id, event_type, performed_by, reason
)
select c.agency_id,
  s.id,
  'BILLING_REQUEST_REJECTED',
  null,
  'Duplicate pending billing request closed during single-request migration'
from closed c
join public.subscriptions s on s.agency_id = c.agency_id;

drop index if exists public.one_pending_billing_request;
create unique index one_pending_billing_request
  on public.billing_requests(agency_id)
  where status = 'PENDING';

create or replace function public.request_billing(
  target uuid,
  kind text,
  desired_plan text default null,
  desired_interval text default null
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  request_id uuid;
begin
  if not private.is_owner(target) then
    raise exception 'Owner access required' using errcode='42501';
  end if;
  if kind not in ('ACTIVATION','RENEWAL','PLAN_CHANGE','CANCELLATION') then
    raise exception 'Invalid request' using errcode='22023';
  end if;
  if kind in ('ACTIVATION','PLAN_CHANGE') and (
    desired_plan is distinct from 'PROFESSIONAL'
    or desired_interval is null
    or desired_interval not in ('MONTHLY','ANNUAL')
    or not exists(
      select 1 from public.subscription_plans
      where code = desired_plan and is_public and is_available
    )
  ) then
    raise exception 'Plan unavailable' using errcode='22023';
  end if;

  insert into public.billing_requests(
    agency_id, requested_by, request_type, plan_code, billing_interval
  ) values (
    target,
    auth.uid(),
    kind,
    case when kind in ('ACTIVATION','PLAN_CHANGE') then desired_plan end,
    case when kind in ('ACTIVATION','PLAN_CHANGE') then desired_interval end
  )
  on conflict (agency_id) where status = 'PENDING'
  do nothing
  returning id into request_id;

  if request_id is null then
    select id into request_id
    from public.billing_requests
    where agency_id = target and status = 'PENDING'
    order by created_at asc, id asc
    limit 1;
  end if;

  return request_id;
end;
$$;

revoke all on function public.request_billing(uuid,text,text,text) from public, anon;
grant execute on function public.request_billing(uuid,text,text,text) to authenticated;
