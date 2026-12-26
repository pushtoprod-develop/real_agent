-- Run only through npm run db:seed:local. All people and businesses are fictional.
-- admin@ owns an agency, agent@ joins it through an invitation, and newuser@ has
-- no agency so the agency-creation flow can be exercised.
begin;
do $$
declare
  scenario text;
  actor uuid;
  admin_id uuid;
  agency uuid;
  invitation uuid;
  property_id uuid := gen_random_uuid();
  customer_id uuid := gen_random_uuid();
  stamp text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
  email_address text;
  identity_fields jsonb;
begin
  for scenario in select unnest(array['admin', 'agent', 'newuser']) loop
    email_address := scenario || '@propvia.example';
    if exists (select 1 from auth.users where email = email_address) then
      continue;
    end if;
    actor := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new)
    values ('00000000-0000-0000-0000-000000000000', actor, 'authenticated', 'authenticated',
      email_address, extensions.crypt('Local-Propvia-Only-2026!', extensions.gen_salt('bf')),
      now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
    insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
    values (actor::text, actor, jsonb_build_object('sub', actor, 'email', email_address, 'email_verified', true),
      'email', now(), now());

    perform set_config('request.jwt.claim.sub', actor::text, true);
    if scenario = 'admin' then
      admin_id := actor;
      agency := public.create_agency('Fictional Realty', 'Fictional Admin');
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
    elsif scenario = 'agent' then
      select m.agency_id, m.user_id into agency, admin_id
      from public.agency_members m join auth.users u on u.id = m.user_id
      where u.email = 'admin@propvia.example';
      insert into public.agency_invitations (agency_id, email, invited_by)
      values (agency, email_address, admin_id) returning id into invitation;
      perform public.accept_agency_invitation(invitation);
    end if;
  end loop;
end $$;
commit;
