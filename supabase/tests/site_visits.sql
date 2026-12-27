\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','sv-admin-a@example.test',now()),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','sv-admin-b@example.test',now()),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','sv-agent-a@example.test',now()),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','sv-outsider@example.test',now());
update public.app_settings set agency_signup_open = true;
set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
select public.create_agency('Visit A') as aid \gset a_
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
select public.create_agency('Visit B') as aid \gset b_
reset role;
insert into public.agency_members(agency_id,user_id,role) values (:'a_aid','cccccccc-cccc-4ccc-8ccc-cccccccccccc','AGENT');
set local role service_role;
select public.server_save_property('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',:'a_aid','11111111-1111-4111-8111-111111111111','{"title":"A listing"}','create');
select public.server_save_property('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',:'b_aid','44444444-4444-4444-8444-444444444444','{"title":"B listing"}','create');
select public.server_save_customer('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',:'a_aid','22222222-2222-4222-8222-222222222222','{"name":"Buyer","phone":"+919800000004"}','{"city":"Pune"}','create');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
do $$
declare c uuid := '22222222-2222-4222-8222-222222222222'; p uuid := '11111111-1111-4111-8111-111111111111';
  agent uuid := 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'; first uuid; second uuid;
begin
 first := public.book_site_visit(c, p, '2030-01-01', '10:00', agent);
 -- A clash is only a warning in the app: the database accepts it.
 perform public.book_site_visit(c, p, '2030-01-01', '10:00', agent);
 begin perform public.book_site_visit(c, '44444444-4444-4444-8444-444444444444', '2030-01-01', '10:00'); raise exception 'Booked another agency property'; exception when sqlstate 'P0002' then null; end;
 begin perform public.book_site_visit(c, p, '2030-01-01', '10:00', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'); raise exception 'Assigned another agency'; exception when foreign_key_violation then null; end;
 begin perform public.record_site_visit(first, 'RESCHEDULED'); raise exception 'Moved without a slot'; exception when sqlstate '22023' then null; end;
 begin perform public.record_site_visit(first, 'MAYBE'); raise exception 'Unknown outcome'; exception when check_violation then null; end;
 -- A bad new slot leaves the visit scheduled.
 begin perform public.record_site_visit(first, 'RESCHEDULED', '', '2030-01-02', '11:00', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'); raise exception 'Bad agent accepted'; exception when foreign_key_violation then null; end;
 if (select outcome from public.site_visits where id = first) is not null then raise exception 'Partial move'; end if;
 perform public.record_site_visit(first, 'RESCHEDULED', 'Raining', '2030-01-02', '11:00', agent);
 select id into second from public.site_visits where visit_date = '2030-01-02' and outcome is null;
 if second is null then raise exception 'New slot missing'; end if;
 perform public.record_site_visit(second, 'INTERESTED', 'Liked it');
 begin perform public.record_site_visit(second, 'CANCELLED'); raise exception 'Recorded twice'; exception when sqlstate 'P0002' then null; end;
 perform public.record_site_visit((select id from public.site_visits where outcome is null), 'CANCELLED');
 perform public.book_site_visit(c, p, '2030-02-01', '09:00', agent);
 begin update public.site_visits set outcome_note = 'x'; raise exception 'Direct update allowed'; exception when insufficient_privilege then null; end;
 begin delete from public.site_visits; raise exception 'Direct delete allowed'; exception when insufficient_privilege then null; end;
end $$;

do $$
declare open_id uuid; viewer text;
begin
 perform set_config('request.jwt.claim.sub','cccccccc-cccc-4ccc-8ccc-cccccccccccc',true);
 if (select count(*) from public.site_visits) <> 4 then raise exception 'Agent cannot see agency visits'; end if;
 select id into open_id from public.site_visits where outcome is null;
 foreach viewer in array array['bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','dddddddd-dddd-4ddd-8ddd-dddddddddddd'] loop
  perform set_config('request.jwt.claim.sub',viewer,true);
  if exists(select 1 from public.site_visits) then raise exception 'Cross agency read by %', viewer; end if;
  begin perform public.record_site_visit(open_id, 'CANCELLED'); raise exception 'Cross agency outcome'; exception when sqlstate 'P0002' then null; end;
  begin perform public.book_site_visit('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', '2030-03-01', '10:00'); raise exception 'Cross agency booking'; exception when insufficient_privilege or sqlstate 'P0002' then null; end;
 end loop;
end $$;
set local role anon;
do $$ begin
 begin perform 1 from public.site_visits; raise exception 'Anonymous read'; exception when insufficient_privilege then null; end;
 begin perform public.book_site_visit('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', '2030-03-01', '10:00'); raise exception 'Anonymous booking'; exception when insufficient_privilege then null; end;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
select public.remove_agent('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
do $$ begin
 if (select count(*) from public.site_visits) <> 4 then raise exception 'Visits removed with the agent'; end if;
 if exists(select 1 from public.site_visits where agent_id is not null) then raise exception 'Still assigned'; end if;
end $$;
reset role;
set local role service_role;
select public.server_save_customer('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',:'a_aid','22222222-2222-4222-8222-222222222222','{}','{}','archive');
reset role;
set local role authenticated;
do $$ begin
 begin perform public.record_site_visit((select id from public.site_visits where outcome is null), 'CANCELLED'); raise exception 'Recorded while archived'; exception when sqlstate '23514' then null; end;
 perform public.delete_customer_permanently('22222222-2222-4222-8222-222222222222');
 if exists(select 1 from public.site_visits) then raise exception 'Visits survived deletion'; end if;
end $$;
reset role;
rollback;
