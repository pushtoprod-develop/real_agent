-- Mirrors the leads table already present in the hosted project (version
-- 20261212100000) so local and hosted migration histories match.
create table public.leads (
  id uuid primary key,
  agency_id uuid not null references public.agencies(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, agency_id),
  check (data ->> 'id' = id::text and data ->> 'agencyId' = agency_id::text),
  check (data ->> 'stage' in ('NEW', 'CONTACTED', 'SITE_VISIT', 'NEGOTIATION', 'WON', 'LOST')),
  check (data ->> 'source' in ('PHONE_CALL', 'WHATSAPP', 'WEBSITE', 'REFERRAL', 'PROPERTY_PORTAL', 'WALK_IN', 'SOCIAL_MEDIA', 'OTHER'))
);
create index leads_agency_updated_idx on public.leads (agency_id, updated_at desc);
create index leads_agency_stage_idx on public.leads (agency_id, (data ->> 'stage'));
alter table public.leads enable row level security;
create policy leads_read on public.leads
  for select to authenticated using (private.can_read(agency_id));
