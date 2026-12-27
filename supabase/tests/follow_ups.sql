\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','fu-admin-a@example.test',now()),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','fu-admin-b@example.test',now()),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','fu-agent-a@example.test',now()),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','fu-outsider@example.test',now());
update public.app_settings set agency_signup_open = true;
set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
select public.create_agency('Follow A') as aid \gset a_
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
select public.create_agency('Follow B') as aid \gset b_
reset role;
insert into public.agency_members(agency_id,user_id,role) values (:'a_aid','cccccccc-cccc-4ccc-8ccc-cccccccccccc','AGENT');
set local role service_role;
select public.server_save_customer('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',:'a_aid','22222222-2222-4222-8222-222222222222','{"name":"Buyer","phone":"+919800000003"}','{"city":"Pune"}','create');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
do $$
declare c uuid := '22222222-2222-4222-8222-222222222222'; first uuid; agent uuid := 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
begin
 first := public.save_follow_up(c, '2020-01-05', '10:30', 'Call back', agent);
 begin perform public.save_follow_up(c, '2020-01-06'); raise exception 'Two open follow-ups'; exception when unique_violation then null; end;
 -- Moving keeps the same record.
 if public.save_follow_up(c, '2020-01-07', null, 'Moved', agent, first) <> first then raise exception 'Move created a record'; end if;
 begin perform public.save_follow_up(c, '2020-01-07', null, '', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', first); raise exception 'Assigned to another agency'; exception when foreign_key_violation then null; end;
 begin perform public.complete_follow_up(first, '  '); raise exception 'Empty result accepted'; exception when sqlstate '22023' then null; end;
 -- A bad next step leaves the follow-up open.
 begin perform public.complete_follow_up(first, 'Spoke', '2020-02-01', null, '', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'); raise exception 'Bad assignee accepted'; exception when foreign_key_violation then null; end;
 if (select completed_at from public.follow_ups where id = first) is not null then raise exception 'Partial completion'; end if;
 perform public.complete_follow_up(first, 'Spoke', '2020-02-01', null, 'Visit next', agent);
 if (select count(*) from public.follow_ups where customer_id = c and completed_at is not null) <> 1 then raise exception 'History missing'; end if;
 if (select count(*) from public.follow_ups where customer_id = c and completed_at is null and due_date = '2020-02-01') <> 1 then raise exception 'Next follow-up missing'; end if;
 begin perform public.complete_follow_up(first, 'Again'); raise exception 'Completed twice'; exception when sqlstate 'P0002' then null; end;
 begin update public.follow_ups set note = 'x'; raise exception 'Direct update allowed'; exception when insufficient_privilege then null; end;
 begin delete from public.follow_ups; raise exception 'Direct delete allowed'; exception when insufficient_privilege then null; end;
end $$;

-- Every member sees the agency's follow-ups; other agencies see and change nothing.
do $$
declare open_id uuid; viewer text;
begin
 perform set_config('request.jwt.claim.sub','cccccccc-cccc-4ccc-8ccc-cccccccccccc',true);
 if (select count(*) from public.follow_ups) <> 2 then raise exception 'Agent cannot see agency follow-ups'; end if;
 select id into open_id from public.follow_ups where completed_at is null;
 foreach viewer in array array['bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','dddddddd-dddd-4ddd-8ddd-dddddddddddd'] loop
  perform set_config('request.jwt.claim.sub',viewer,true);
  if exists(select 1 from public.follow_ups) then raise exception 'Cross agency read by %', viewer; end if;
  begin perform public.complete_follow_up(open_id, 'Intrude'); raise exception 'Cross agency completion'; exception when sqlstate 'P0002' then null; end;
  begin perform public.save_follow_up('22222222-2222-4222-8222-222222222222', '2020-03-01', null, '', null, open_id); raise exception 'Cross agency move'; exception when insufficient_privilege or sqlstate 'P0002' then null; end;
 end loop;
end $$;
set local role anon;
do $$ begin
 begin perform 1 from public.follow_ups; raise exception 'Anonymous read'; exception when insufficient_privilege then null; end;
 begin perform public.save_follow_up('22222222-2222-4222-8222-222222222222', '2020-03-01'); raise exception 'Anonymous write'; exception when insufficient_privilege then null; end;
end $$;

-- Removing the agent leaves the follow-up, unassigned.
set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
select public.remove_agent('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
do $$ begin
 if (select count(*) from public.follow_ups) <> 2 then raise exception 'Follow-ups removed with the agent'; end if;
 if exists(select 1 from public.follow_ups where assignee_id is not null) then raise exception 'Still assigned'; end if;
end $$;

-- An archived customer's follow-ups cannot change; deleting the customer removes them.
reset role;
set local role service_role;
select public.server_save_customer('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',:'a_aid','22222222-2222-4222-8222-222222222222','{}','{}','archive');
reset role;
set local role authenticated;
do $$ begin
 begin perform public.complete_follow_up((select id from public.follow_ups where completed_at is null), 'Done'); raise exception 'Completed while archived'; exception when sqlstate '23514' then null; end;
 perform public.delete_customer_permanently('22222222-2222-4222-8222-222222222222');
 if exists(select 1 from public.follow_ups) then raise exception 'Follow-ups survived deletion'; end if;
end $$;
reset role;
rollback;
