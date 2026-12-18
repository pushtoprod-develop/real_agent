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
-- Bulk import: admins only, new records on every run, all-or-nothing.
set local role service_role;
select public.server_import_records('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',:'a_aid','[{"title":"Imported one"},{"title":"Imported two"}]','[{"customer":{"name":"Imported buyer"},"requirement":{"city":"Pune"}}]');
select public.server_import_records('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',:'a_aid','[{"title":"Imported one"},{"title":"Imported two"}]','[{"customer":{"name":"Imported buyer"},"requirement":{"city":"Pune"}}]');
do $$ begin
 if (select count(*) from public.properties where agency_id=current_setting('test.agency_a')::uuid and data->>'title' like 'Imported%') <> 4 then raise exception 'Repeat import must create new records'; end if;
 if (select count(distinct id) from public.properties where agency_id=current_setting('test.agency_a')::uuid and data->>'title' like 'Imported%') <> 4 then raise exception 'Imported records must have distinct ids'; end if;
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
