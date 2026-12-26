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

-- Another agency's admin and a user without an agency see none of agency A's
-- customer data and cannot write it.
insert into auth.users(id,email,email_confirmed_at) values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','outsider@example.test',now()),('ffffffff-ffff-4fff-8fff-ffffffffffff','agent@example.test',now());
insert into public.agency_members(agency_id,user_id,role) values (:'a_aid','ffffffff-ffff-4fff-8fff-ffffffffffff','AGENT');
insert into public.shortlists(customer_id,property_id,agency_id,created_by) values ('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111',:'a_aid','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
set local role authenticated;
do $$ declare viewer text; a uuid := current_setting('test.agency_a')::uuid; begin
 -- Positive control: agency A's own agent does see the rows.
 perform set_config('request.jwt.claim.sub','ffffffff-ffff-4fff-8fff-ffffffffffff',true);
 if not exists(select 1 from public.customers where agency_id=a) or not exists(select 1 from public.customer_requirements where agency_id=a) or not exists(select 1 from public.shortlists where agency_id=a) then raise exception 'Member cannot read own agency'; end if;
 foreach viewer in array array['bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'] loop
  perform set_config('request.jwt.claim.sub',viewer,true);
  if exists(select 1 from public.customers where agency_id=a) then raise exception 'Cross agency customer read by %', viewer; end if;
  if exists(select 1 from public.customer_requirements where agency_id=a) then raise exception 'Cross agency requirement read by %', viewer; end if;
  if exists(select 1 from public.shortlists where agency_id=a) then raise exception 'Cross agency shortlist read by %', viewer; end if;
  begin update public.customers set data='{}'; raise exception 'Direct customer update allowed'; exception when insufficient_privilege then null; end;
  begin delete from public.customers; raise exception 'Direct customer delete allowed'; exception when insufficient_privilege then null; end;
 end loop;
 if exists(select 1 from public.customers) then raise exception 'User without an agency read customers'; end if;
 -- Clients can neither read nor write the security log.
 begin perform 1 from public.security_events; raise exception 'Client read security log'; exception when insufficient_privilege then null; end;
 begin perform public.record_security_event('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',a,'EXPORT'); raise exception 'Client recorded event'; exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Security events: agency admins only, limited per agency and action per hour.
set local role service_role;
do $$ declare a uuid := current_setting('test.agency_a')::uuid; b uuid := current_setting('test.agency_b')::uuid; admin_a uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; begin
 begin perform public.record_security_event('ffffffff-ffff-4fff-8fff-ffffffffffff',a,'EXPORT'); raise exception 'Agent recorded event'; exception when insufficient_privilege then null; end;
 begin perform public.record_security_event(admin_a,b,'EXPORT'); raise exception 'Cross agency event'; exception when insufficient_privilege then null; end;
 begin perform public.record_security_event(admin_a,a,'OTHER'); raise exception 'Unknown action accepted'; exception when sqlstate '22023' then null; end;
 for i in 1..5 loop perform public.record_security_event(admin_a,a,'EXPORT'); end loop;
 begin perform public.record_security_event(admin_a,a,'EXPORT'); raise exception 'Export limit not enforced'; exception when sqlstate 'PT429' then null; end;
 if (select count(*) from public.security_events where agency_id=a and actor=admin_a and action='EXPORT') <> 5 then raise exception 'Wrong number of events'; end if;
 for i in 1..20 loop perform public.record_security_event(admin_a,a,'IMPORT'); perform public.record_security_event(admin_a,a,'INVITE'); end loop;
 begin perform public.record_security_event(admin_a,a,'IMPORT'); raise exception 'Import limit not enforced'; exception when sqlstate 'PT429' then null; end;
 begin perform public.record_security_event(admin_a,a,'INVITE'); raise exception 'Invite limit not enforced'; exception when sqlstate 'PT429' then null; end;
 -- Limits are separate for each agency.
 perform public.record_security_event('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',b,'EXPORT');
 begin delete from public.security_events; raise exception 'Log can be deleted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Events older than an hour no longer count.
update public.security_events set created_at = now() - interval '61 minutes';
set local role service_role;
select public.record_security_event('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',:'a_aid','EXPORT');
reset role;
rollback;
