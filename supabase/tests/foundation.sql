\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
select public.create_agency('Agency A') as aid \gset a_
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
select public.create_agency('Agency B') as aid \gset b_
do $$ begin
 if (select count(*) from public.agencies) <> 1 then raise exception 'cross-tenant read'; end if;
 if (select trial_ends_at - trial_started_at from public.subscriptions) <> interval '7 days' then raise exception 'trial duration'; end if;
end $$;
select public.request_billing(:'b_aid','ACTIVATION','PROFESSIONAL','MONTHLY') as first_request \gset
select public.request_billing(:'b_aid','ACTIVATION','PROFESSIONAL','MONTHLY') as second_request \gset
select (:'first_request' = :'second_request') as same_request \gset
\if :same_request
\else
  \echo 'Retry produced duplicate request'
  \quit 1
\endif
select set_config('test.agency_a', :'a_aid', true);
do $$ begin
 begin
   perform public.request_billing(current_setting('test.agency_a')::uuid,'ACTIVATION','PROFESSIONAL','MONTHLY');
   raise exception 'cross-tenant request allowed';
 exception when insufficient_privilege then null;
 end;
 begin
   insert into public.properties(id,agency_id,data) values(gen_random_uuid(),current_setting('test.agency_a')::uuid,'{}');
   raise exception 'unvalidated property write allowed';
 exception when insufficient_privilege then null;
 end;
 begin
   perform public.request_billing((select agency_id from public.agency_members limit 1),'ACTIVATION',null,null);
   raise exception 'empty plan accepted';
 exception when sqlstate '22023' then null;
 end;
end $$;
do $$ begin
 begin perform public.create_agency('Duplicate agency'); raise exception 'duplicate trial allowed'; exception when unique_violation then null; end;
 begin perform public.request_billing((select agency_id from public.agency_members limit 1),'ACTIVATION','FOUNDING','MONTHLY'); raise exception 'founding allowed'; exception when sqlstate '22023' then null; end;
end $$;
reset role;
update public.subscriptions set trial_ends_at=now()-interval '1 second', trial_started_at=now()-interval '8 days' where agency_id=:'b_aid';
set local role authenticated;
do $$ begin
 if private.can_mutate((select agency_id from public.agency_members limit 1)) then raise exception 'expired write allowed'; end if;
end $$;
rollback;
