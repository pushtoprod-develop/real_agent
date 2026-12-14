-- Run only through npm run db:seed:local. All people and businesses are fictional.
begin;
do $$
declare
  scenario text;
  actor uuid;
  agency uuid;
  property_id uuid;
  customer_id uuid;
  subscription_id uuid;
  admin_id uuid := 'ecbb8f13-beef-4320-a001-000000000001';
  stamp text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
  price public.plan_prices%rowtype;
  email_address text;
  identity_fields jsonb;
begin
  for scenario in select unnest(array['admin', 'trial', 'paid', 'grace', 'expired', 'export']) loop
    email_address := scenario || '@propvia.example';
    if exists (select 1 from auth.users where email = email_address) then
      continue;
    end if;
    actor := case when scenario = 'admin' then admin_id else gen_random_uuid() end;
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new)
    values ('00000000-0000-0000-0000-000000000000', actor, 'authenticated', 'authenticated',
      email_address, extensions.crypt('Local-Propvia-Only-2026!', extensions.gen_salt('bf')),
      now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
    insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
    values (actor::text, actor, jsonb_build_object('sub', actor, 'email', email_address, 'email_verified', true),
      'email', now(), now());

    if scenario = 'admin' then
      insert into public.platform_admins(user_id) values (actor);
      continue;
    end if;

    perform set_config('request.jwt.claim.sub', actor::text, true);
    agency := public.create_agency('Fictional ' || initcap(scenario) || ' Realty');
    property_id := gen_random_uuid();
    customer_id := gen_random_uuid();
    identity_fields := jsonb_build_object('agencyId', agency, 'createdAt', stamp, 'updatedAt', stamp);

    insert into public.properties (id, agency_id, data)
    values (property_id, agency, identity_fields || jsonb_build_object('id', property_id) ||
      '{"title":"Cedar Court 101","societyName":"Cedar Court","city":"Pune","locality":"Baner","transactionType":"SALE","propertyType":"FLAT","availability":"AVAILABLE","bhk":2,"carpetAreaSqft":780,"priceInr":6500000,"archivedAt":null}');
    insert into public.customers (id, agency_id, data)
    values (customer_id, agency, identity_fields || jsonb_build_object('id', customer_id) ||
      '{"name":"Fictional Buyer","phone":"+12025550100","status":"NEW","archivedAt":null}');
    insert into public.customer_requirements (id, agency_id, customer_id, data)
    select id, agency, customer_id, identity_fields || jsonb_build_object('id', id, 'customerId', customer_id) ||
      '{"transactionType":"BUY","propertyType":"FLAT","city":"Pune","preferredLocalities":["Baner"],"preferredBhks":[2],"maximumBudgetInr":7000000,"isActive":true}'
    from (select gen_random_uuid() as id) as requirement;
    insert into public.shortlists (customer_id, property_id, agency_id, created_by)
    values (customer_id, property_id, agency, actor);

    select id into subscription_id from public.subscriptions where agency_id = agency;
    if scenario = 'paid' then
      select * into strict price from public.plan_prices
      where plan_code = 'PROFESSIONAL' and billing_interval = 'MONTHLY' and effective_until is null;
      update public.subscriptions set status = 'ACTIVE', plan_code = price.plan_code,
        plan_price_id = price.id, billing_interval = price.billing_interval,
        agreed_amount_minor = price.amount_minor, current_period_start = now(),
        current_period_end = now() + interval '1 month', grace_period_ends_at = now() + interval '1 month 3 days',
        payment_provider = 'MANUAL' where id = subscription_id;
      insert into public.manual_payments (agency_id, subscription_id, plan_code, billing_interval,
        amount_minor, reference, reference_normalized, received_at, verified_by)
      values (agency, subscription_id, price.plan_code, price.billing_interval, price.amount_minor,
        'LOCAL-PAID-001', 'local-paid-001', now(), admin_id);
    elsif scenario <> 'trial' then
      update public.subscriptions set
        status = case when scenario = 'export' then 'EXPIRED' else 'TRIALING' end,
        trial_started_at = now() - interval '12 days',
        trial_ends_at = now() - case when scenario = 'grace' then interval '1 day' else interval '5 days' end,
        grace_period_ends_at = now() + case when scenario = 'grace' then interval '2 days' else interval '-2 days' end
      where id = subscription_id;
    end if;
    if scenario in ('trial', 'export') then
      insert into public.billing_requests (agency_id, requested_by, request_type, plan_code, billing_interval)
      values (agency, actor, 'ACTIVATION', 'PROFESSIONAL', 'MONTHLY');
    end if;
  end loop;
end $$;
commit;
