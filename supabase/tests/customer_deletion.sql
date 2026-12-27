\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','del-admin-a@example.test',now()),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','del-admin-b@example.test',now()),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','del-agent-a@example.test',now()),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','del-outsider@example.test',now());
update public.app_settings set agency_signup_open = true;
set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
select public.create_agency('Delete A') as aid \gset a_
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
select public.create_agency('Delete B') as aid \gset b_
reset role;
insert into public.agency_members(agency_id,user_id,role) values (:'a_aid','cccccccc-cccc-4ccc-8ccc-cccccccccccc','AGENT');
select set_config('test.a', :'a_aid', true);
set local role service_role;
select public.server_save_property('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',:'a_aid','11111111-1111-4111-8111-111111111111','{"title":"Listing"}','create');
select public.server_save_customer('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',:'a_aid','22222222-2222-4222-8222-222222222222','{"name":"Buyer","phone":"+919800000002"}','{"city":"Pune"}','create');
reset role;
insert into public.shortlists(customer_id,property_id,agency_id,created_by) values ('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111',:'a_aid','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

create function pg_temp.remaining() returns text language sql as $$
  select concat_ws(',',
    (select count(*) from public.customers where id='22222222-2222-4222-8222-222222222222'),
    (select count(*) from public.customer_requirements where customer_id='22222222-2222-4222-8222-222222222222'),
    (select count(*) from public.shortlists where customer_id='22222222-2222-4222-8222-222222222222'),
    (select count(*) from public.customer_deletions where agency_id=current_setting('test.a')::uuid))
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
do $$ begin
 begin perform public.delete_customer_permanently('22222222-2222-4222-8222-222222222222'); raise exception 'Deleted an active customer'; exception when sqlstate '23514' then null; end;
end $$;
reset role;
set local role service_role;
select public.server_save_customer('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',:'a_aid','22222222-2222-4222-8222-222222222222','{}','{}','archive');
reset role;

-- Agent, another agency's admin and a user without an agency are refused.
set local role authenticated;
do $$ begin
 perform set_config('request.jwt.claim.sub','cccccccc-cccc-4ccc-8ccc-cccccccccccc',true);
 begin perform public.delete_customer_permanently('22222222-2222-4222-8222-222222222222'); raise exception 'Agent deleted'; exception when insufficient_privilege then null; end;
 begin delete from public.customers; raise exception 'Direct delete allowed'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
 begin perform public.delete_customer_permanently('22222222-2222-4222-8222-222222222222'); raise exception 'Other agency deleted'; exception when sqlstate 'P0002' then null; end;
 perform set_config('request.jwt.claim.sub','dddddddd-dddd-4ddd-8ddd-dddddddddddd',true);
 begin perform public.delete_customer_permanently('22222222-2222-4222-8222-222222222222'); raise exception 'Outsider deleted'; exception when insufficient_privilege then null; end;
end $$;
set local role anon;
do $$ begin
 begin perform public.delete_customer_permanently('22222222-2222-4222-8222-222222222222'); raise exception 'Anonymous deleted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if pg_temp.remaining() <> '1,1,1,0' then raise exception 'Refused attempts changed data: %', pg_temp.remaining(); end if;
end $$;

-- A failure part way through deletes nothing.
create function public.test_fail_delete() returns trigger language plpgsql as $$ begin raise exception 'forced failure'; end $$;
create trigger test_fail_delete before delete on public.customers for each row execute function public.test_fail_delete();
set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
do $$ begin
 begin perform public.delete_customer_permanently('22222222-2222-4222-8222-222222222222'); raise exception 'Failure ignored';
 exception when raise_exception then if sqlerrm <> 'forced failure' then raise; end if; end;
end $$;
reset role;
do $$ begin
 if pg_temp.remaining() <> '1,1,1,0' then raise exception 'Partial delete: %', pg_temp.remaining(); end if;
end $$;
drop trigger test_fail_delete on public.customers;
drop function public.test_fail_delete();

set local role authenticated;
select public.delete_customer_permanently('22222222-2222-4222-8222-222222222222');
reset role;
do $$ begin
 if pg_temp.remaining() <> '0,0,0,1' then raise exception 'Delete incomplete: %', pg_temp.remaining(); end if;
 if (select deleted_by from public.customer_deletions where agency_id=current_setting('test.a')::uuid) <> 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' then raise exception 'Wrong actor'; end if;
 if (select string_agg(column_name, ',' order by column_name) from information_schema.columns where table_schema='public' and table_name='customer_deletions') <> 'agency_id,deleted_at,deleted_by,id' then raise exception 'Deletion record holds more than who and when'; end if;
end $$;

-- Only the agency's admin reads the record.
set local role authenticated;
do $$ begin
 if (select count(*) from public.customer_deletions) <> 1 then raise exception 'Admin cannot read record'; end if;
 perform set_config('request.jwt.claim.sub','cccccccc-cccc-4ccc-8ccc-cccccccccccc',true);
 if exists(select 1 from public.customer_deletions) then raise exception 'Agent read record'; end if;
 perform set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
 if exists(select 1 from public.customer_deletions) then raise exception 'Cross agency record read'; end if;
end $$;
reset role;

-- The same mobile number can be added again.
set local role service_role;
select public.server_save_customer('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',:'a_aid','33333333-3333-4333-8333-333333333333','{"name":"Buyer again","phone":"+919800000002"}','{"city":"Pune"}','create');
reset role;
rollback;
