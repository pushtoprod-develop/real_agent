-- Protected platform administration and manual payment verification.
-- No client table access is granted; all mutations are authenticated admin RPCs.

create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete restrict,
  granted_by uuid references auth.users(id) on delete restrict,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  check (revoked_at is null or revoked_at > granted_at)
);

create table public.manual_payments (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null,
  subscription_id uuid not null,
  plan_code text not null,
  billing_interval text not null check (billing_interval in ('MONTHLY','ANNUAL')),
  amount_minor bigint not null check (amount_minor > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  reference text not null check (length(btrim(reference)) between 3 and 160),
  reference_normalized text not null unique,
  received_at timestamptz not null,
  status text not null default 'VERIFIED' check (status in ('VERIFIED','REJECTED')),
  notes text not null default '' check (length(notes) <= 500),
  verified_by uuid not null references auth.users(id) on delete restrict,
  verified_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  foreign key (subscription_id, agency_id)
    references public.subscriptions(id, agency_id) on delete restrict,
  foreign key (plan_code) references public.subscription_plans(code)
);
create index manual_payments_agency_idx on public.manual_payments(agency_id, received_at desc);
create index manual_payments_subscription_idx on public.manual_payments(subscription_id, received_at desc);

alter table public.subscription_events
  add column if not exists reason text not null default '';

alter table public.platform_admins enable row level security;
alter table public.manual_payments enable row level security;

revoke all on table public.platform_admins, public.manual_payments
  from public, anon, authenticated;

create or replace function private.is_platform_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.platform_admins p
    where p.user_id = (select auth.uid()) and p.revoked_at is null
  )
$$;
revoke all on function private.is_platform_admin() from public, anon, service_role;
grant execute on function private.is_platform_admin() to authenticated;

create or replace function public.admin_list_billing_requests()
returns table (
  request_id uuid,
  agency_id uuid,
  agency_name text,
  request_type text,
  plan_code text,
  billing_interval text,
  request_status text,
  requested_at timestamptz,
  subscription_status text,
  current_period_end timestamptz
)
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;
  return query
    select br.id, br.agency_id, a.name, br.request_type, br.plan_code,
      br.billing_interval, br.status, br.created_at, s.status, s.current_period_end
    from public.billing_requests br
    join public.agencies a on a.id = br.agency_id
    join public.subscriptions s on s.agency_id = br.agency_id
    where br.status = 'PENDING'
    order by br.created_at asc;
end;
$$;
revoke all on function public.admin_list_billing_requests() from public, anon;
grant execute on function public.admin_list_billing_requests() to authenticated;

create or replace function public.admin_verify_manual_payment(
  target_request uuid,
  payment_reference text,
  received_amount_minor bigint,
  payment_received_at timestamptz,
  payment_notes text default ''
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  req record;
  sub record;
  price record;
  normalized text;
  payment_id uuid;
  period_start timestamptz;
  period_end timestamptz;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;
  if payment_received_at is null or payment_received_at > now() then
    raise exception 'Payment date is invalid' using errcode = '22023';
  end if;
  if received_amount_minor is null or received_amount_minor <= 0 then
    raise exception 'Payment amount is invalid' using errcode = '22023';
  end if;
  if length(btrim(coalesce(payment_reference, ''))) not between 3 and 160 then
    raise exception 'Payment reference is invalid' using errcode = '22023';
  end if;
  if length(coalesce(payment_notes, '')) > 500 then
    raise exception 'Payment notes are too long' using errcode = '22023';
  end if;

  select br.id, br.agency_id, br.request_type, br.plan_code, br.billing_interval,
    br.status
  into req
  from public.billing_requests br
  where br.id = target_request
  for update;
  if req.id is null or req.status <> 'PENDING' then
    raise exception 'Billing request is not pending' using errcode = 'P0002';
  end if;
  if req.request_type not in ('ACTIVATION','RENEWAL','PLAN_CHANGE')
    or req.plan_code is null or req.billing_interval is null then
    raise exception 'This request cannot be activated by payment' using errcode = '22023';
  end if;

  select pp.id, pp.amount_minor
  into price
  from public.plan_prices pp
  where pp.plan_code = req.plan_code
    and pp.billing_interval = req.billing_interval
    and pp.effective_from <= payment_received_at
    and (pp.effective_until is null or payment_received_at < pp.effective_until)
  order by pp.effective_from desc
  limit 1;
  if price.id is null or price.amount_minor <> received_amount_minor then
    raise exception 'Payment amount does not match the agreed plan price' using errcode = '22023';
  end if;

  normalized := lower(regexp_replace(btrim(payment_reference), '\\s+', '', 'g'));
  select s.id, s.current_period_end
  into sub
  from public.subscriptions s
  where s.agency_id = req.agency_id
  for update;

  period_start := greatest(coalesce(sub.current_period_end, payment_received_at), payment_received_at);
  period_end := case req.billing_interval
    when 'MONTHLY' then period_start + interval '1 month'
    else period_start + interval '1 year'
  end;

  insert into public.manual_payments(
    agency_id, subscription_id, plan_code, billing_interval, amount_minor,
    reference, reference_normalized, received_at, verified_by, notes
  ) values (
    req.agency_id, sub.id, req.plan_code, req.billing_interval, received_amount_minor,
    btrim(payment_reference), normalized, payment_received_at, actor,
    coalesce(payment_notes, '')
  ) returning id into payment_id;

  update public.subscriptions
  set plan_code = req.plan_code,
      plan_price_id = price.id,
      status = 'ACTIVE',
      billing_interval = req.billing_interval,
      agreed_amount_minor = received_amount_minor,
      currency = 'INR',
      current_period_start = period_start,
      current_period_end = period_end,
      grace_period_ends_at = period_end + interval '7 days',
      cancel_at_period_end = false,
      cancelled_at = null,
      payment_provider = 'MANUAL',
      updated_at = now()
  where id = sub.id and agency_id = req.agency_id;

  update public.billing_requests set status = 'COMPLETED' where id = req.id;

  insert into public.subscription_events(
    agency_id, subscription_id, event_type, performed_by, reason
  ) values (
    req.agency_id, sub.id, 'PAYMENT_VERIFIED', actor,
    'Manual payment ' || normalized || ' verified'
  );

  return payment_id;
end;
$$;
revoke all on function public.admin_verify_manual_payment(uuid,text,bigint,timestamptz,text)
  from public, anon;
grant execute on function public.admin_verify_manual_payment(uuid,text,bigint,timestamptz,text)
  to authenticated;

create or replace function public.admin_reject_billing_request(
  target_request uuid,
  rejection_reason text
) returns void
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := (select auth.uid());
declare req record;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;
  if length(btrim(coalesce(rejection_reason, ''))) not between 3 and 500 then
    raise exception 'A rejection reason is required' using errcode = '22023';
  end if;
  select id, agency_id, status into req
  from public.billing_requests where id = target_request for update;
  if req.id is null or req.status <> 'PENDING' then
    raise exception 'Billing request is not pending' using errcode = 'P0002';
  end if;
  update public.billing_requests set status = 'REJECTED' where id = req.id;
  insert into public.subscription_events(
    agency_id, subscription_id, event_type, performed_by, reason
  ) values (
    req.agency_id,
    (select s.id from public.subscriptions s where s.agency_id = req.agency_id),
    'BILLING_REQUEST_REJECTED',
    actor,
    btrim(rejection_reason)
  );
end;
$$;
revoke all on function public.admin_reject_billing_request(uuid,text) from public, anon;
grant execute on function public.admin_reject_billing_request(uuid,text) to authenticated;

create or replace function public.admin_set_subscription_state(
  target_agency uuid,
  requested_action text,
  action_reason text
) returns void
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := (select auth.uid());
declare sub record;
declare next_status text;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;
  if requested_action not in ('CANCEL_AT_PERIOD_END','SUSPEND','REACTIVATE') then
    raise exception 'Invalid subscription action' using errcode = '22023';
  end if;
  if length(btrim(coalesce(action_reason, ''))) not between 3 and 500 then
    raise exception 'A reason is required' using errcode = '22023';
  end if;

  select * into sub from public.subscriptions where agency_id = target_agency for update;
  if sub.id is null then
    raise exception 'Subscription not found' using errcode = 'P0002';
  end if;

  if requested_action = 'CANCEL_AT_PERIOD_END' then
    if sub.status not in ('ACTIVE','CANCELLED') then
      raise exception 'Only an active subscription can be cancelled' using errcode = '22023';
    end if;
    next_status := 'CANCELLED';
    update public.subscriptions
    set status = next_status, cancel_at_period_end = true, cancelled_at = now(), updated_at = now()
    where id = sub.id;
    insert into public.subscription_events(agency_id,subscription_id,event_type,performed_by,reason)
      values (target_agency,sub.id,'SUBSCRIPTION_CANCELLED',actor,btrim(action_reason));
  elsif requested_action = 'SUSPEND' then
    next_status := 'SUSPENDED';
    update public.subscriptions set status = next_status, updated_at = now() where id = sub.id;
    insert into public.subscription_events(agency_id,subscription_id,event_type,performed_by,reason)
      values (target_agency,sub.id,'SUBSCRIPTION_SUSPENDED',actor,btrim(action_reason));
  else
    if sub.current_period_end is not null and sub.current_period_end > now() then
      next_status := 'ACTIVE';
    else
      next_status := 'EXPIRED';
    end if;
    update public.subscriptions
    set status = next_status, cancel_at_period_end = false, cancelled_at = null, updated_at = now()
    where id = sub.id;
    insert into public.subscription_events(agency_id,subscription_id,event_type,performed_by,reason)
      values (target_agency,sub.id,'SUBSCRIPTION_REACTIVATED',actor,btrim(action_reason));
  end if;
end;
$$;
revoke all on function public.admin_set_subscription_state(uuid,text,text) from public, anon;
grant execute on function public.admin_set_subscription_state(uuid,text,text) to authenticated;
