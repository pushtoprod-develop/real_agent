-- Standardise the post-expiry read-only window at three days.
-- The trial remains seven days; this migration changes only the grace window.

update public.subscriptions
set grace_period_ends_at = case
  when status = 'TRIALING' then trial_ends_at + interval '3 days'
  when current_period_end is not null then current_period_end + interval '3 days'
  else grace_period_ends_at
end,
updated_at = now()
where status <> 'SUSPENDED';

-- Keep newly-created trials at seven trial days plus three grace days.
create or replace function public.create_agency(agency_name text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  agency uuid;
  sub_id uuid;
  started timestamptz := now();
begin
  if uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if length(btrim(agency_name)) not between 1 and 120 then
    raise exception 'Invalid agency name' using errcode = '22023';
  end if;

  insert into public.agencies(name)
  values (btrim(agency_name))
  returning id into agency;

  insert into public.agency_members(agency_id, user_id, role)
  values (agency, uid, 'OWNER');

  insert into public.subscriptions(
    agency_id,
    status,
    trial_started_at,
    trial_ends_at,
    grace_period_ends_at
  )
  values (
    agency,
    'TRIALING',
    started,
    started + interval '7 days',
    started + interval '10 days'
  )
  returning id into sub_id;

  insert into public.subscription_events(
    agency_id,
    subscription_id,
    event_type,
    performed_by
  )
  values (agency, sub_id, 'TRIAL_STARTED', uid);

  return agency;
end;
$$;

revoke all on function public.create_agency(text) from public, anon;
grant execute on function public.create_agency(text) to authenticated;

-- The payment verifier is repeated so future paid periods also receive three
-- days of grace. Keep the latest reference-normalisation behaviour intact.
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

  select br.id, br.agency_id, br.request_type, br.plan_code,
    br.billing_interval, br.status
  into req
  from public.billing_requests br
  where br.id = target_request
  for update;
  if req.id is null or req.status <> 'PENDING' then
    raise exception 'Billing request is not pending' using errcode = 'P0002';
  end if;
  if req.request_type not in ('ACTIVATION', 'RENEWAL', 'PLAN_CHANGE')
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

  normalized := lower(regexp_replace(btrim(payment_reference), '[[:space:]]+', '', 'g'));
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
  )
  values (
    req.agency_id, sub.id, req.plan_code, req.billing_interval,
    received_amount_minor, btrim(payment_reference), normalized,
    payment_received_at, actor, coalesce(payment_notes, '')
  )
  returning id into payment_id;

  update public.subscriptions
  set plan_code = req.plan_code,
      plan_price_id = price.id,
      status = 'ACTIVE',
      billing_interval = req.billing_interval,
      agreed_amount_minor = received_amount_minor,
      currency = 'INR',
      current_period_start = period_start,
      current_period_end = period_end,
      grace_period_ends_at = period_end + interval '3 days',
      cancel_at_period_end = false,
      cancelled_at = null,
      payment_provider = 'MANUAL',
      updated_at = now()
  where id = sub.id and agency_id = req.agency_id;

  update public.billing_requests
  set status = 'COMPLETED'
  where id = req.id;

  insert into public.subscription_events(
    agency_id, subscription_id, event_type, performed_by, reason
  )
  values (
    req.agency_id,
    sub.id,
    'PAYMENT_VERIFIED',
    actor,
    'Manual payment ' || normalized || ' verified'
  );

  return payment_id;
end;
$$;

revoke all on function public.admin_verify_manual_payment(
  uuid, text, bigint, timestamptz, text
) from public, anon;
grant execute on function public.admin_verify_manual_payment(
  uuid, text, bigint, timestamptz, text
) to authenticated;
