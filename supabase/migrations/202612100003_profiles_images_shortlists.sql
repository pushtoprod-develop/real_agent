-- Agency-scoped profile, property image metadata and persistent shortlists.
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  agency_id uuid not null references public.agencies(id) on delete restrict,
  display_name text not null default '' check (length(display_name) <= 120),
  phone text not null default '' check (length(phone) <= 32),
  whatsapp_phone text not null default '' check (length(whatsapp_phone) <= 32),
  updated_at timestamptz not null default now()
);
create index if not exists profiles_agency_idx on public.profiles(agency_id);

create table if not exists public.property_images (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete restrict,
  property_id uuid not null,
  storage_path text not null unique,
  alt text not null default 'Property image' check (length(alt) <= 160),
  display_order integer not null default 0 check (display_order >= 0),
  created_at timestamptz not null default now(),
  foreign key (property_id, agency_id) references public.properties(id, agency_id) on delete cascade
);
create index if not exists property_images_property_idx on public.property_images(agency_id, property_id, display_order);

create table if not exists public.shortlists (
  customer_id uuid not null,
  property_id uuid not null,
  agency_id uuid not null references public.agencies(id) on delete restrict,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (customer_id, property_id),
  foreign key (customer_id, agency_id) references public.customers(id, agency_id) on delete cascade,
  foreign key (property_id, agency_id) references public.properties(id, agency_id) on delete cascade
);
create index if not exists shortlists_agency_customer_idx on public.shortlists(agency_id, customer_id);

alter table public.profiles enable row level security;
alter table public.property_images enable row level security;
alter table public.shortlists enable row level security;
create policy profiles_self on public.profiles for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy images_member_read on public.property_images for select to authenticated using (private.is_member(agency_id));
create policy shortlists_member_read on public.shortlists for select to authenticated using (private.is_member(agency_id));

insert into storage.buckets (id, name, public) values ('property-images', 'property-images', false)
on conflict (id) do nothing;
create policy property_images_read on storage.objects for select to authenticated using (
  bucket_id = 'property-images' and private.is_member((storage.foldername(name))[1]::uuid)
);
create policy property_images_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'property-images' and private.is_member((storage.foldername(name))[1]::uuid)
);
create policy property_images_delete on storage.objects for delete to authenticated using (
  bucket_id = 'property-images' and private.is_member((storage.foldername(name))[1]::uuid)
);
