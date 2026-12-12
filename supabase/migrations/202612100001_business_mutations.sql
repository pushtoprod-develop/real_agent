-- Service-only transaction boundary. The application authenticates the caller
-- and validates domain input before invoking these functions.
create function private.assert_writer(actor uuid, agency uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if actor is null or not exists(select 1 from public.agency_members m where m.user_id=actor and m.agency_id=agency) then
    raise exception 'Access denied' using errcode='42501';
  end if;
  -- Serialize with subscription state changes before checking the actual period.
  perform 1 from public.subscriptions s where s.agency_id=agency for update;
  if not exists (
    select 1 from public.subscriptions s where s.agency_id=agency and
    ((s.status='TRIALING' and now() >= s.trial_started_at and now() < s.trial_ends_at)
    or (s.status in ('ACTIVE','CANCELLED') and now() >= s.current_period_start and now() < s.current_period_end
      and (s.plan_code <> 'FOUNDING' or (s.introductory_price_ends_at is not null and now() < s.introductory_price_ends_at))))
  ) then raise exception 'Subscription does not allow changes' using errcode='42501'; end if;
end $$;
revoke all on function private.assert_writer(uuid,uuid) from public,anon,authenticated;

create function public.server_save_property(actor uuid, agency uuid, record_id uuid, payload jsonb, operation text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare old jsonb; saved jsonb; stamp text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
 perform private.assert_writer(actor,agency);
 if operation not in ('create','update','archive','restore') then raise exception 'Invalid operation' using errcode='22023'; end if;
 select data into old from public.properties where id=record_id and agency_id=agency for update;
 if operation='create' then
   if old is not null then raise exception 'Already exists' using errcode='23505'; end if;
   saved := payload || jsonb_build_object('id',record_id,'agencyId',agency,'createdAt',stamp,'updatedAt',stamp,'archivedAt',null);
   insert into public.properties(id,agency_id,data) values(record_id,agency,saved);
 else
   if old is null then raise exception 'Property not found' using errcode='P0002'; end if;
   if operation='update' then
     if old->>'archivedAt' is not null then raise exception 'Restore before editing' using errcode='23514'; end if;
     saved := payload || jsonb_build_object('id',record_id,'agencyId',agency,'createdAt',old->>'createdAt','updatedAt',stamp,'archivedAt',null);
     if old ? 'images' then saved := saved || jsonb_build_object('images',old->'images'); end if;
   elsif operation='archive' then
     saved := old || jsonb_build_object('archivedAt',coalesce(old->>'archivedAt',stamp),'updatedAt',stamp);
   else
     saved := old || jsonb_build_object('archivedAt',null,'updatedAt',stamp);
   end if;
   update public.properties set data=saved,updated_at=now() where id=record_id and agency_id=agency;
 end if;
 return saved;
end $$;

create function public.server_save_customer(actor uuid, agency uuid, record_id uuid, customer_payload jsonb, requirement_payload jsonb, operation text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare old jsonb; old_requirement jsonb; saved jsonb; req jsonb; req_id uuid;
 stamp text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
 perform private.assert_writer(actor,agency);
 if operation not in ('create','update','archive','restore','requirement') then raise exception 'Invalid operation' using errcode='22023'; end if;
 select data into old from public.customers where id=record_id and agency_id=agency for update;
 if operation='create' then
   if old is not null then raise exception 'Already exists' using errcode='23505'; end if;
   saved := customer_payload || jsonb_build_object('id',record_id,'agencyId',agency,'createdAt',stamp,'updatedAt',stamp,'archivedAt',null);
   insert into public.customers(id,agency_id,data) values(record_id,agency,saved);
 else
   if old is null then raise exception 'Customer not found' using errcode='P0002'; end if;
   if operation in ('update','requirement') and old->>'archivedAt' is not null then raise exception 'Restore before editing' using errcode='23514'; end if;
   if operation='update' then
     saved := customer_payload || jsonb_build_object('id',record_id,'agencyId',agency,'createdAt',old->>'createdAt','updatedAt',stamp,'archivedAt',null);
   elsif operation='archive' then
     saved := old || jsonb_build_object('archivedAt',coalesce(old->>'archivedAt',stamp),'updatedAt',stamp);
   elsif operation='restore' then
     saved := old || jsonb_build_object('archivedAt',null,'updatedAt',stamp);
   else saved := old || jsonb_build_object('updatedAt',stamp);
   end if;
   update public.customers set data=saved,updated_at=now() where id=record_id and agency_id=agency;
 end if;
 select id,data into req_id,old_requirement from public.customer_requirements
   where customer_id=record_id and agency_id=agency and (data->>'isActive')::boolean for update;
 if operation in ('create','update','requirement') then
   if req_id is null then req_id:=gen_random_uuid(); end if;
   req := requirement_payload || jsonb_build_object('id',req_id,'customerId',record_id,'agencyId',agency,'createdAt',coalesce(old_requirement->>'createdAt',stamp),'updatedAt',stamp,'isActive',true);
   insert into public.customer_requirements(id,agency_id,customer_id,data) values(req_id,agency,record_id,req)
     on conflict(id) do update set data=excluded.data,updated_at=now();
 else req := old_requirement;
 end if;
 return jsonb_build_object('customer',saved,'requirement',req);
end $$;
revoke all on function public.server_save_property(uuid,uuid,uuid,jsonb,text) from public,anon,authenticated;
revoke all on function public.server_save_customer(uuid,uuid,uuid,jsonb,jsonb,text) from public,anon,authenticated;
grant execute on function public.server_save_property(uuid,uuid,uuid,jsonb,text) to service_role;
grant execute on function public.server_save_customer(uuid,uuid,uuid,jsonb,jsonb,text) to service_role;

-- Never expose the earlier draft mutation to signed-in users.
revoke all on function public.save_customer_record(jsonb,jsonb) from public, anon, authenticated;
