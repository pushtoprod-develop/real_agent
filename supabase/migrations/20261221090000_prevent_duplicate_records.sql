-- Stop duplicate records.
--
-- Customer identity: the mobile number (stored normalised, e.g. +919876543210),
-- unique per agency. Archived customers keep their number, so a returning
-- customer is restored instead of added again.
--
-- Property identity: there is no natural id, so a listing is the same property
-- when title, city, locality, society, transaction type, property type and BHK
-- match after trimming, lower-casing and collapsing spaces. Price is left out on
-- purpose: re-uploading a listing with a revised price should update it, not
-- create a second listing.
--
-- Existing duplicates must be removed before this migration can run. It never
-- deletes anything itself.

do $$
declare
  customer_groups integer;
  property_groups integer;
begin
  select count(*) into customer_groups from (
    select 1 from public.customers
    group by agency_id, data->>'phone' having count(*) > 1
  ) d;
  select count(*) into property_groups from (
    select 1 from public.properties
    group by agency_id,
      regexp_replace(lower(btrim(data->>'title')), '\s+', ' ', 'g'),
      regexp_replace(lower(btrim(data->>'city')), '\s+', ' ', 'g'),
      regexp_replace(lower(btrim(data->>'locality')), '\s+', ' ', 'g'),
      regexp_replace(lower(btrim(coalesce(data->>'societyName', ''))), '\s+', ' ', 'g'),
      data->>'transactionType', data->>'propertyType', coalesce(data->>'bhk', '')
    having count(*) > 1
  ) d;
  if customer_groups > 0 or property_groups > 0 then
    raise exception
      'Duplicate records exist (% customer phone numbers, % property listings appear more than once). Remove the duplicates, then run this migration again.',
      customer_groups, property_groups
      using errcode = '23505';
  end if;
end $$;

create unique index customers_agency_phone_key
  on public.customers (agency_id, (data->>'phone'));

create unique index properties_agency_listing_key
  on public.properties (
    agency_id,
    regexp_replace(lower(btrim(data->>'title')), '\s+', ' ', 'g'),
    regexp_replace(lower(btrim(data->>'city')), '\s+', ' ', 'g'),
    regexp_replace(lower(btrim(data->>'locality')), '\s+', ' ', 'g'),
    regexp_replace(lower(btrim(coalesce(data->>'societyName', ''))), '\s+', ' ', 'g'),
    (data->>'transactionType'),
    (data->>'propertyType'),
    coalesce(data->>'bhk', '')
  );

-- Bulk import now skips rows that already exist (or repeat earlier rows of the
-- same file) instead of creating them again. Rows that are invalid still reject
-- the whole import, as before. The unique indexes above are the single source of
-- truth for "already exists"; each row runs in its own savepoint.
drop function public.server_import_records(uuid, uuid, jsonb, jsonb);
create function public.server_import_records(
  actor uuid,
  agency uuid,
  property_rows jsonb,
  customer_rows jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  item jsonb;
  index_name text;
  property_count integer := 0;
  customer_count integer := 0;
  skipped_properties integer := 0;
  skipped_customers integer := 0;
begin
  if actor is null or not exists (
    select 1 from public.agency_members m
    where m.user_id = actor and m.agency_id = agency and m.role = 'ADMIN'
  ) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if jsonb_typeof(property_rows) is distinct from 'array'
    or jsonb_typeof(customer_rows) is distinct from 'array'
    or jsonb_array_length(property_rows) > 500
    or jsonb_array_length(customer_rows) > 500 then
    raise exception 'Invalid import' using errcode = '22023';
  end if;

  for item in select value from jsonb_array_elements(property_rows) loop
    begin
      perform public.server_save_property(actor, agency, gen_random_uuid(), item, 'create');
      property_count := property_count + 1;
    exception when unique_violation then
      get stacked diagnostics index_name = constraint_name;
      if index_name is distinct from 'properties_agency_listing_key' then raise; end if;
      skipped_properties := skipped_properties + 1;
    end;
  end loop;
  for item in select value from jsonb_array_elements(customer_rows) loop
    begin
      perform public.server_save_customer(
        actor, agency, gen_random_uuid(), item->'customer', item->'requirement', 'create');
      customer_count := customer_count + 1;
    exception when unique_violation then
      get stacked diagnostics index_name = constraint_name;
      if index_name is distinct from 'customers_agency_phone_key' then raise; end if;
      skipped_customers := skipped_customers + 1;
    end;
  end loop;
  return jsonb_build_object(
    'properties', property_count,
    'customers', customer_count,
    'skippedProperties', skipped_properties,
    'skippedCustomers', skipped_customers);
end $$;
revoke all on function public.server_import_records(uuid, uuid, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.server_import_records(uuid, uuid, jsonb, jsonb) to service_role;
