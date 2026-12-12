-- Agency and subscription foundation. No service key is available to the browser.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.agency_members (
  agency_id uuid not null references public.agencies(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  role text not null check (role in ('OWNER', 'AGENT')),
  created_at timestamptz not null default now(),
  primary key (agency_id, user_id),
  unique (user_id)
);
create index agency_members_user_idx on public.agency_members(user_id);
create table public.subscription_plans (
  code text primary key,
  name text not null,
  is_public boolean not null default false,
  is_available boolean not null default false
);
create table public.plan_prices (
  id uuid primary key default gen_random_uuid(),
  plan_code text not null references public.subscription_plans(code),
  billing_interval text not null check (billing_interval in ('MONTHLY','ANNUAL')),
  amount_minor bigint not null check (amount_minor > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  effective_from timestamptz not null default now(),
  effective_until timestamptz,
  check (effective_until is null or effective_until > effective_from),
  unique (id, plan_code)
);
create table public.plan_entitlements (
  plan_code text not null references public.subscription_plans(code),
  feature_key text not null,
  is_enabled boolean not null,
  usage_limit bigint check (usage_limit is null or usage_limit >= 0),
  primary key(plan_code, feature_key)
);
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null unique references public.agencies(id) on delete restrict,
  plan_code text references public.subscription_plans(code),
  plan_price_id uuid,
  status text not null check (status in ('TRIALING','ACTIVE','PAST_DUE','EXPIRED','CANCELLED','SUSPENDED')),
  billing_interval text check (billing_interval in ('MONTHLY','ANNUAL')),
  agreed_amount_minor bigint check (agreed_amount_minor > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  trial_started_at timestamptz not null,
  trial_ends_at timestamptz not null,
  current_period_start timestamptz,
  current_period_end timestamptz,
  grace_period_ends_at timestamptz not null,
  introductory_price_ends_at timestamptz,
  cancel_at_period_end boolean not null default false,
  cancelled_at timestamptz,
  payment_provider text check (payment_provider in ('MANUAL','RAZORPAY')),
  external_subscription_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (plan_price_id,plan_code) references public.plan_prices(id,plan_code),
  unique (id, agency_id),
  check (trial_ends_at > trial_started_at),
  check (current_period_end is null or current_period_start < current_period_end),
  check (status not in ('ACTIVE','CANCELLED') or
    (plan_code is not null and plan_price_id is not null and billing_interval is not null and
     agreed_amount_minor is not null and current_period_start is not null and current_period_end is not null)),
  check (status <> 'TRIALING' or (plan_code is null and current_period_end is null))
);
create table public.subscription_events (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null,
  subscription_id uuid not null,
  event_type text not null,
  performed_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (subscription_id, agency_id) references public.subscriptions(id, agency_id)
);
create table public.founding_customer_allocations (
  slot smallint primary key check (slot between 1 and 10),
  agency_id uuid not null unique references public.agencies(id),
  subscription_id uuid not null unique,
  allocated_at timestamptz not null default now(),
  introductory_price_ends_at timestamptz not null,
  foreign key (subscription_id, agency_id) references public.subscriptions(id, agency_id)
);
create table public.billing_requests (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id),
  requested_by uuid not null references auth.users(id),
  request_type text not null check (request_type in ('ACTIVATION','RENEWAL','PLAN_CHANGE','CANCELLATION')),
  plan_code text references public.subscription_plans(code),
  billing_interval text check (billing_interval in ('MONTHLY','ANNUAL')),
  status text not null default 'PENDING' check (status in ('PENDING','COMPLETED','REJECTED')),
  created_at timestamptz not null default now()
);
create unique index one_pending_billing_request on public.billing_requests(agency_id,request_type) where status = 'PENDING';

insert into public.subscription_plans(code,name,is_public,is_available) values
 ('FOUNDING','Founding Customer',false,false),('PROFESSIONAL','Professional',true,true),('AGENCY','Agency',true,false);
insert into public.plan_prices(plan_code,billing_interval,amount_minor) values
 ('FOUNDING','MONTHLY',29900),('PROFESSIONAL','MONTHLY',59900),
 ('PROFESSIONAL','ANNUAL',599900),('AGENCY','MONTHLY',149900);
insert into public.plan_entitlements(plan_code,feature_key,is_enabled)
 select p.code, f.key, true from public.subscription_plans p
 cross join (values ('PROPERTY_INVENTORY'),('CUSTOMER_MANAGEMENT'),('PROPERTY_MATCHING'),('PROPERTY_SHORTLISTING'),('WHATSAPP_SHARING')) f(key)
 where p.code in ('FOUNDING','PROFESSIONAL');
insert into public.plan_entitlements(plan_code,feature_key,is_enabled,usage_limit)
 values ('FOUNDING','MAX_AGENT_ACCOUNTS',true,1),('PROFESSIONAL','MAX_AGENT_ACCOUNTS',true,1),('AGENCY','MAX_AGENT_ACCOUNTS',false,5);

create function private.is_member(target uuid) returns boolean
 language sql stable security definer set search_path = ''
 as $$ select exists(select 1 from public.agency_members where agency_id=target and user_id=(select auth.uid())) $$;
create function private.is_owner(target uuid) returns boolean
 language sql stable security definer set search_path = ''
 as $$ select exists(select 1 from public.agency_members where agency_id=target and user_id=(select auth.uid()) and role='OWNER') $$;
create function private.can_mutate(target uuid) returns boolean
 language sql stable security definer set search_path = ''
 as $$
 select private.is_member(target) and exists (
   select 1 from public.subscriptions s where s.agency_id=target and
   ((s.status='TRIALING' and now() >= s.trial_started_at and now() < s.trial_ends_at)
    or (s.status in ('ACTIVE','CANCELLED') and now() >= s.current_period_start and now() < s.current_period_end
      and (s.plan_code <> 'FOUNDING' or (s.introductory_price_ends_at is not null and now() < s.introductory_price_ends_at))))
 ) $$;
create function private.can_read(target uuid) returns boolean
 language sql stable security definer set search_path = ''
 as $$ select private.is_member(target) and exists(select 1 from public.subscriptions where agency_id=target and status <> 'SUSPENDED') $$;

grant usage on schema private to authenticated;
grant execute on function private.is_member(uuid), private.is_owner(uuid), private.can_mutate(uuid), private.can_read(uuid) to authenticated;

alter table public.agencies enable row level security;
alter table public.agency_members enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.plan_prices enable row level security;
alter table public.plan_entitlements enable row level security;
alter table public.subscriptions enable row level security;
alter table public.subscription_events enable row level security;
alter table public.founding_customer_allocations enable row level security;
alter table public.billing_requests enable row level security;

create policy agency_read on public.agencies for select to authenticated using (private.is_member(id));
create policy membership_read on public.agency_members for select to authenticated using (private.is_member(agency_id));
create policy public_plans on public.subscription_plans for select to anon, authenticated using (is_public);
create policy public_prices on public.plan_prices for select to anon, authenticated using (exists(select 1 from public.subscription_plans p where p.code=plan_code and p.is_public));
create policy public_entitlements on public.plan_entitlements for select to anon, authenticated using (exists(select 1 from public.subscription_plans p where p.code=plan_code and p.is_public));
create policy billing_owner_read on public.subscriptions for select to authenticated using (private.is_owner(agency_id));
create policy billing_requests_owner_read on public.billing_requests for select to authenticated using (private.is_owner(agency_id));
grant select on public.agencies, public.agency_members, public.subscriptions, public.billing_requests to authenticated;
grant select on public.subscription_plans, public.plan_prices, public.plan_entitlements to anon, authenticated;

-- One user may create one agency. Membership, trial and audit event commit atomically.
create function public.create_agency(agency_name text) returns uuid
 language plpgsql security definer set search_path = ''
 as $$
 declare uid uuid := auth.uid(); agency uuid; sub_id uuid; started timestamptz := now();
 begin
   if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
   if length(btrim(agency_name)) not between 1 and 120 then raise exception 'Invalid agency name' using errcode='22023'; end if;
   insert into public.agencies(name) values(btrim(agency_name)) returning id into agency;
   insert into public.agency_members(agency_id,user_id,role) values(agency,uid,'OWNER');
   insert into public.subscriptions(agency_id,status,trial_started_at,trial_ends_at,grace_period_ends_at)
     values(agency,'TRIALING',started,started+interval '7 days',started+interval '14 days') returning id into sub_id;
   insert into public.subscription_events(agency_id,subscription_id,event_type,performed_by)
     values(agency,sub_id,'TRIAL_STARTED',uid);
   return agency;
 end $$;
revoke all on function public.create_agency(text) from public, anon;
grant execute on function public.create_agency(text) to authenticated;

create function public.request_billing(target uuid, kind text, desired_plan text default null, desired_interval text default null)
 returns uuid language plpgsql security definer set search_path = ''
 as $$
 declare request_id uuid;
 begin
   if not private.is_owner(target) then raise exception 'Owner access required' using errcode='42501'; end if;
   if kind not in ('ACTIVATION','RENEWAL','PLAN_CHANGE','CANCELLATION') then raise exception 'Invalid request' using errcode='22023'; end if;
   if kind in ('ACTIVATION','PLAN_CHANGE') and (
     desired_plan is distinct from 'PROFESSIONAL' or desired_interval is null or desired_interval not in ('MONTHLY','ANNUAL') or
     not exists(select 1 from public.subscription_plans where code=desired_plan and is_public and is_available)
   ) then raise exception 'Plan unavailable' using errcode='22023'; end if;
   insert into public.billing_requests(agency_id,requested_by,request_type,plan_code,billing_interval)
     values(target,auth.uid(),kind,case when kind in ('ACTIVATION','PLAN_CHANGE') then desired_plan end,
       case when kind in ('ACTIVATION','PLAN_CHANGE') then desired_interval end)
     on conflict (agency_id,request_type) where status='PENDING' do nothing returning id into request_id;
   if request_id is null then select id into request_id from public.billing_requests where agency_id=target and request_type=kind and status='PENDING'; end if;
   return request_id;
 end $$;
revoke all on function public.request_billing(uuid,text,text,text) from public, anon;
grant execute on function public.request_billing(uuid,text,text,text) to authenticated;

-- JSON data retains the existing domain representation while RLS controls tenant access.
create table public.properties (
  id uuid primary key,
  agency_id uuid not null references public.agencies(id),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id, agency_id),
  check (data->>'id' = id::text and data->>'agencyId' = agency_id::text)
);
create table public.customers (
  id uuid primary key,
  agency_id uuid not null references public.agencies(id),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id, agency_id),
  check (data->>'id' = id::text and data->>'agencyId' = agency_id::text)
);
create table public.customer_requirements (
  id uuid primary key,
  agency_id uuid not null,
  customer_id uuid not null,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key(customer_id,agency_id) references public.customers(id,agency_id),
  check (data->>'id'=id::text and data->>'agencyId'=agency_id::text and data->>'customerId'=customer_id::text)
);
create unique index one_active_requirement on public.customer_requirements(customer_id) where (data->>'isActive')::boolean is true;
create index properties_agency_idx on public.properties(agency_id);
create index customers_agency_idx on public.customers(agency_id);
create index requirements_agency_idx on public.customer_requirements(agency_id);
alter table public.properties enable row level security;
alter table public.customers enable row level security;
alter table public.customer_requirements enable row level security;

create policy property_read on public.properties for select to authenticated using (private.can_read(agency_id));
create policy customer_read on public.customers for select to authenticated using (private.can_read(agency_id));
create policy requirement_read on public.customer_requirements for select to authenticated using (private.can_read(agency_id));
create policy property_insert on public.properties for insert to authenticated with check (private.can_mutate(agency_id));
create policy property_update on public.properties for update to authenticated using (private.can_mutate(agency_id)) with check (private.can_mutate(agency_id));
-- Customer and requirement changes will be performed by an authenticated transaction.
grant select on public.properties to authenticated;
grant select on public.customers, public.customer_requirements to authenticated;

create function public.save_customer_record(customer_data jsonb, requirement_data jsonb)
 returns void language plpgsql security definer set search_path = ''
 as $$
 declare agency uuid; v_customer_id uuid; v_requirement_id uuid; previous jsonb; new_customer boolean;
 begin
   agency := (customer_data->>'agencyId')::uuid;
   v_customer_id := (customer_data->>'id')::uuid;
   v_requirement_id := (requirement_data->>'id')::uuid;
   if not private.can_mutate(agency) then raise exception 'Write access denied' using errcode='42501'; end if;
   if (requirement_data->>'agencyId')::uuid <> agency or (requirement_data->>'customerId')::uuid <> v_customer_id then
     raise exception 'Customer ownership mismatch' using errcode='22023';
   end if;
   select data into previous from public.customers where id=v_customer_id and agency_id=agency for update;
   new_customer := previous is null;
   if not new_customer and previous->>'archivedAt' is not null then
     raise exception 'Restore this customer before editing' using errcode='23514';
   end if;
   if not new_customer and customer_data->>'createdAt' is distinct from previous->>'createdAt' then
     raise exception 'Created timestamp is immutable' using errcode='22023';
   end if;
   if exists(select 1 from public.customer_requirements where public.customer_requirements.customer_id=v_customer_id and public.customer_requirements.agency_id=agency and id<>v_requirement_id and (data->>'isActive')::boolean) then
     raise exception 'Active requirement already exists' using errcode='23505';
   end if;
   insert into public.customers(id,agency_id,data) values(v_customer_id,agency,customer_data)
     on conflict(id) do update set data=excluded.data,updated_at=now() where public.customers.agency_id=agency;
   if not found then raise exception 'Customer ownership mismatch' using errcode='42501'; end if;
   insert into public.customer_requirements(id,agency_id,customer_id,data) values(v_requirement_id,agency,v_customer_id,requirement_data)
     on conflict(id) do update set data=excluded.data,updated_at=now()
       where public.customer_requirements.agency_id=agency and public.customer_requirements.customer_id=v_customer_id;
   if not found then raise exception 'Requirement ownership mismatch' using errcode='42501'; end if;
 end $$;
revoke all on function public.save_customer_record(jsonb,jsonb) from public, anon;
-- No client execute grant until full domain validation is implemented.
