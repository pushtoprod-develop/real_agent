\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','admin-a@example.test',now()),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','admin-b@example.test',now()),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','agent@example.test',now()),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','other@example.test',now());
set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
select public.create_agency('Agency A','Admin A') as aid \gset a_
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
select public.create_agency('Agency B') as aid \gset b_
do $$ begin
 if (select count(*) from public.agencies) <> 1 then raise exception 'cross-tenant read'; end if;
 begin perform public.create_agency('Duplicate agency'); raise exception 'second agency allowed'; exception when unique_violation then null; end;
end $$;

-- Admin A invites an agent. Only admins can invite.
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
select public.invite_agent(' Agent@Example.test ') as first_invite \gset
select public.invite_agent('agent@example.test') as second_invite \gset
select (:'first_invite' = :'second_invite') as same_invite \gset
\if :same_invite
\else
  \echo 'Repeated invitation produced a duplicate'
  \quit 1
\endif
do $$ begin
 begin perform public.invite_agent('not-an-email'); raise exception 'invalid email accepted'; exception when sqlstate '22023' then null; end;
 begin perform public.invite_agent('admin-b@example.test'); raise exception 'existing member invited'; exception when unique_violation then null; end;
end $$;
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
do $$ begin
 -- Another agency's open invitation neither blocks this one nor is visible.
 perform public.invite_agent('agent@example.test');
 if (select count(*) from public.agency_invitations) <> 1 then raise exception 'cross-tenant invitation read'; end if;
end $$;

-- The invited user joins as an agent. Others without an invitation do not join.
select set_config('request.jwt.claim.sub','dddddddd-dddd-4ddd-8ddd-dddddddddddd',true);
select set_config('test.invite_a', :'first_invite', true);
do $$ begin
 if public.list_my_invitations() <> '[]'::jsonb then raise exception 'saw another address invitations'; end if;
 begin perform public.accept_agency_invitation(current_setting('test.invite_a')::uuid); raise exception 'accepted another address invitation'; exception when sqlstate 'P0002' then null; end;
 begin perform public.decline_agency_invitation(current_setting('test.invite_a')::uuid); raise exception 'declined another address invitation'; exception when sqlstate 'P0002' then null; end;
end $$;
select set_config('request.jwt.claim.sub','cccccccc-cccc-4ccc-8ccc-cccccccccccc',true);
-- Both invitations are offered, and nothing is joined until one is chosen.
do $$ begin
 if jsonb_array_length(public.list_my_invitations()) <> 2 then raise exception 'expected two invitations'; end if;
 if exists(select 1 from public.agency_members where user_id = auth.uid()) then raise exception 'joined without consent'; end if;
 perform public.decline_agency_invitation((select (i->>'id')::uuid from jsonb_array_elements(public.list_my_invitations()) i where i->>'agencyName' = 'Agency B'));
 if jsonb_array_length(public.list_my_invitations()) <> 1 then raise exception 'declined invitation still offered'; end if;
end $$;
select public.accept_agency_invitation(:'first_invite') as joined \gset
select (:'joined' = :'a_aid') as joined_a \gset
\if :joined_a
\else
  \echo 'Invitation joined the wrong agency'
  \quit 1
\endif
do $$ begin
 if (select role from public.agency_members where user_id = auth.uid()) <> 'AGENT' then raise exception 'wrong role'; end if;
 begin perform public.accept_agency_invitation(current_setting('test.invite_a')::uuid); raise exception 'invitation reused'; exception when unique_violation then null; end;
 if (select jsonb_array_length(public.list_agency_team()->'members')) <> 2 then raise exception 'roster'; end if;
 if (select jsonb_array_length(public.list_agency_team()->'invitations')) <> 0 then raise exception 'agent saw invitations'; end if;
 begin perform public.invite_agent('x@example.test'); raise exception 'agent invited'; exception when insufficient_privilege then null; end;
 begin perform public.remove_agent('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'); raise exception 'agent removed admin'; exception when insufficient_privilege then null; end;
 begin insert into public.agency_members(agency_id,user_id,role) values((select agency_id from public.agency_members limit 1),auth.uid(),'ADMIN'); raise exception 'membership escalation allowed'; exception when insufficient_privilege then null; end;
end $$;

-- Admin removes the agent.
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
select public.remove_agent('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
do $$ begin
 if exists(select 1 from public.agency_members where user_id='cccccccc-cccc-4ccc-8ccc-cccccccccccc') then raise exception 'agent not removed'; end if;
 begin perform public.remove_agent('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'); raise exception 'admin removed'; exception when sqlstate 'P0002' then null; end;
end $$;
-- Closing agency sign-up blocks create_agency; clients cannot change the setting.
do $$ begin
 begin update public.app_settings set agency_signup_open = true; raise exception 'client changed settings'; exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.app_settings set agency_signup_open = false;
set local role authenticated;
select set_config('request.jwt.claim.sub','dddddddd-dddd-4ddd-8ddd-dddddddddddd',true);
do $$ begin
 begin perform public.create_agency('Closed agency'); raise exception 'sign-up not blocked'; exception when insufficient_privilege then null; end;
end $$;

rollback;
