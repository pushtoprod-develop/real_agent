-- Protected detail read for the platform billing request review page.

create or replace function public.admin_get_billing_request(target_request uuid)
returns table (
  request_id uuid,
  agency_id uuid,
  agency_name text,
  requested_by uuid,
  request_type text,
  plan_code text,
  billing_interval text,
  request_status text,
  requested_at timestamptz,
  subscription_status text,
  trial_ends_at timestamptz,
  grace_period_ends_at timestamptz,
  current_period_start timestamptz,
  current_period_end timestamptz,
  agreed_amount_minor bigint,
  cancel_at_period_end boolean
)
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;

  return query
    select br.id,
      br.agency_id,
      a.name,
      br.requested_by,
      br.request_type,
      br.plan_code,
      br.billing_interval,
      br.status,
      br.created_at,
      s.status,
      s.trial_ends_at,
      s.grace_period_ends_at,
      s.current_period_start,
      s.current_period_end,
      s.agreed_amount_minor,
      s.cancel_at_period_end
    from public.billing_requests br
    join public.agencies a on a.id = br.agency_id
    join public.subscriptions s on s.agency_id = br.agency_id
    where br.id = target_request;

  if not found then
    raise exception 'Billing request not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.admin_get_billing_request(uuid) from public, anon;
grant execute on function public.admin_get_billing_request(uuid) to authenticated;
