-- RatMap SF: sightings table
-- Run this in the Supabase SQL editor (or via supabase db push).

-- PostGIS is required for the GEOGRAPHY type (pre-installed on Supabase).
create extension if not exists postgis;

create table if not exists public.sightings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  location geography(point, 4326) not null,
  image_url text,
  reporter_id text not null,
  sighting_type text not null,
  confidence_score int not null default 50
    check (confidence_score between 0 and 100)
);

create index if not exists sightings_location_idx
  on public.sightings using gist (location);

create index if not exists sightings_created_at_idx
  on public.sightings (created_at desc);

-- Row Level Security: anyone can read and report sightings.
alter table public.sightings enable row level security;

drop policy if exists "Public read access" on public.sightings;
create policy "Public read access"
  on public.sightings for select
  using (true);

drop policy if exists "Public insert access" on public.sightings;
create policy "Public insert access"
  on public.sightings for insert
  with check (true);

-- Helper RPC: return sightings with plain lon/lat columns so the client
-- doesn't need to parse PostGIS WKB.
create or replace function public.get_sightings()
returns table (
  id uuid,
  created_at timestamptz,
  longitude double precision,
  latitude double precision,
  image_url text,
  reporter_id text,
  sighting_type text,
  confidence_score int
)
language sql
stable
as $$
  select
    s.id,
    s.created_at,
    st_x(s.location::geometry) as longitude,
    st_y(s.location::geometry) as latitude,
    s.image_url,
    s.reporter_id,
    s.sighting_type,
    s.confidence_score
  from public.sightings s
  order by s.created_at desc;
$$;

-- Helper RPC: insert a sighting from lon/lat.
create or replace function public.report_sighting(
  in_longitude double precision,
  in_latitude double precision,
  in_image_url text,
  in_reporter_id text,
  in_sighting_type text,
  in_confidence_score int
)
returns uuid
language sql
volatile
as $$
  insert into public.sightings
    (location, image_url, reporter_id, sighting_type, confidence_score)
  values (
    st_setsrid(st_makepoint(in_longitude, in_latitude), 4326)::geography,
    in_image_url,
    in_reporter_id,
    in_sighting_type,
    in_confidence_score
  )
  returning id;
$$;

-- Storage bucket for sighting photos (public read).
insert into storage.buckets (id, name, public)
values ('sighting-images', 'sighting-images', true)
on conflict (id) do nothing;

drop policy if exists "Public upload to sighting-images" on storage.objects;
create policy "Public upload to sighting-images"
  on storage.objects for insert
  with check (bucket_id = 'sighting-images');

drop policy if exists "Public read of sighting-images" on storage.objects;
create policy "Public read of sighting-images"
  on storage.objects for select
  using (bucket_id = 'sighting-images');
