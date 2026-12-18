-- Bulk import for agency admins. Every call creates new records with new ids, so
-- importing the same file twice creates the records twice. The whole call is one
-- transaction: if any row is rejected, nothing is saved.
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
  property_count integer := 0;
  customer_count integer := 0;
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
    perform public.server_save_property(actor, agency, gen_random_uuid(), item, 'create');
    property_count := property_count + 1;
  end loop;
  for item in select value from jsonb_array_elements(customer_rows) loop
    perform public.server_save_customer(
      actor, agency, gen_random_uuid(), item->'customer', item->'requirement', 'create');
    customer_count := customer_count + 1;
  end loop;
  return jsonb_build_object('properties', property_count, 'customers', customer_count);
end $$;
revoke all on function public.server_import_records(uuid, uuid, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.server_import_records(uuid, uuid, jsonb, jsonb) to service_role;
