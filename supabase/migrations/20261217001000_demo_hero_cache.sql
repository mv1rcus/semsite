-- Cached illustrative hero photographs. The app serves the resolved JPEG by key;
-- anonymous and authenticated clients never get direct read/write access.
create table if not exists public.demo_hero_cache (
  key text primary key check (key ~ '^[0-9a-f]{64}$'),
  ready boolean not null default false,
  claimed_at timestamptz not null default now()
);
alter table public.demo_hero_cache enable row level security;
revoke all on table public.demo_hero_cache from anon, authenticated, public;
grant select, insert, update on table public.demo_hero_cache to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('demo-hero', 'demo-hero', false, 1050000, array['image/jpeg'])
on conflict (id) do nothing;
