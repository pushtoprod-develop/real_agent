\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a@example.test',now()),('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b@example.test',now());
set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
select public.create_agency('Agency A') as aid \gset a_
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
select public.create_agency('Agency B') as aid \gset b_
select set_config('test.agency_a', :'a_aid', true);
select set_config('test.agency_b', :'b_aid', true);
do $$ begin
 begin perform public.server_save_property('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',current_setting('test.agency_a')::uuid,gen_random_uuid(),'{}','create'); raise exception 'Authenticated user called privileged RPC'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
select public.server_save_property('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',:'a_aid','11111111-1111-4111-8111-111111111111','{"title":"One"}','create');
select public.server_save_customer('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',:'a_aid','22222222-2222-4222-8222-222222222222','{"name":"Buyer"}','{"city":"Pune"}','create');
do $$ begin
 begin perform public.server_save_property('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',current_setting('test.agency_a')::uuid,'11111111-1111-4111-8111-111111111111','{}','archive'); raise exception 'Cross agency write'; exception when insufficient_privilege then null; end;
 begin perform public.server_save_customer('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',current_setting('test.agency_a')::uuid,'22222222-2222-4222-8222-222222222222','{}','{}','invalid'); raise exception 'Invalid operation'; exception when sqlstate '22023' then null; end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
do $$ begin
 if exists(select 1 from public.properties where agency_id=current_setting('test.agency_a')::uuid) then raise exception 'Cross agency read'; end if;
 begin update public.properties set data='{}'; raise exception 'Direct property update allowed'; exception when insufficient_privilege then null; end;
 begin insert into public.agency_members(agency_id,user_id,role) values(current_setting('test.agency_a')::uuid,auth.uid(),'ADMIN'); raise exception 'Membership escalation allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from public.customers where agency_id=current_setting('test.agency_a')::uuid) <> 1 or (select count(*) from public.customer_requirements where agency_id=current_setting('test.agency_a')::uuid) <> 1 then raise exception 'Customer transaction inconsistent'; end if;
end $$;
-- Bulk import: admins only, duplicates skipped, all-or-nothing.
set local role service_role;
select set_config('test.import_rows', '[{"title":"Imported one","city":"Pune","locality":"Baner","transactionType":"SALE","propertyType":"FLAT","bhk":2},{"title":"  imported   TWO ","city":"Pune","locality":"Baner","transactionType":"SALE","propertyType":"FLAT","bhk":3},{"title":"Imported one","city":"Pune","locality":"Baner","transactionType":"SALE","propertyType":"FLAT","bhk":2}]', true);
select set_config('test.import_customers', '[{"customer":{"name":"Imported buyer","phone":"+919800000001"},"requirement":{"city":"Pune"}},{"customer":{"name":"Same number again","phone":"+919800000001"},"requirement":{"city":"Pune"}}]', true);
do $$ declare first_run jsonb; second_run jsonb; begin
 first_run := public.server_import_records('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',current_setting('test.agency_a')::uuid,current_setting('test.import_rows')::jsonb,current_setting('test.import_customers')::jsonb);
 if first_run <> '{"properties":2,"customers":1,"skippedProperties":1,"skippedCustomers":1}'::jsonb then raise exception 'First import: repeats within a file must be skipped, got %', first_run; end if;
 second_run := public.server_import_records('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',current_setting('test.agency_a')::uuid,current_setting('test.import_rows')::jsonb,current_setting('test.import_customers')::jsonb);
 if second_run <> '{"properties":0,"customers":0,"skippedProperties":3,"skippedCustomers":2}'::jsonb then raise exception 'Re-import must skip everything, got %', second_run; end if;
 if (select count(*) from public.properties where agency_id=current_setting('test.agency_a')::uuid and data->>'title' ilike '%imported%') <> 2 then raise exception 'Re-import must not create records'; end if;
 if (select count(*) from public.customers where agency_id=current_setting('test.agency_a')::uuid and data->>'phone'='+919800000001') <> 1 then raise exception 'Customer phone must be unique'; end if;
 -- Direct saves are protected too, including edits that would collide.
 begin perform public.server_save_customer('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',current_setting('test.agency_a')::uuid,gen_random_uuid(),'{"name":"Dup","phone":"+919800000001"}','{"city":"Pune"}','create'); raise exception 'Duplicate customer phone accepted'; exception when unique_violation then null; end;
 -- The same number is fine in another agency.
 perform public.server_save_customer('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',current_setting('test.agency_b')::uuid,gen_random_uuid(),'{"name":"Other agency","phone":"+919800000001"}','{"city":"Pune"}','create');
 begin perform public.server_import_records('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',current_setting('test.agency_a')::uuid,'[]','[]'); raise exception 'Cross agency import'; exception when insufficient_privilege then null; end;
 begin perform public.server_import_records('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',current_setting('test.agency_a')::uuid,'{}','[]'); raise exception 'Invalid payload accepted'; exception when sqlstate '22023' then null; end;
 begin perform public.server_import_records('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',current_setting('test.agency_a')::uuid,'[{"title":"Rolled back"},"not an object"]','[]'); raise exception 'Bad row accepted'; exception when others then if sqlerrm = 'Bad row accepted' then raise; end if; end;
 if exists(select 1 from public.properties where data->>'title'='Rolled back') then raise exception 'Import was not all-or-nothing'; end if;
end $$;
reset role;
set local role authenticated;
do $$ begin
 begin perform public.server_import_records('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',current_setting('test.agency_a')::uuid,'[]','[]'); raise exception 'Authenticated user called import'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
