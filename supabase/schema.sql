-- 好奇美食家  Schema
-- Paste into Supabase SQL editor and run.

create extension if not exists "pgcrypto";

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  nickname text not null unique,
  pin_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_norm text not null unique,
  cover_url text,
  created_at timestamptz not null default now()
);

create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  avg_price numeric(10, 2) not null,
  rating_price smallint not null check (rating_price between 1 and 5),
  rating_taste smallint not null check (rating_taste between 1 and 5),
  rating_env smallint not null check (rating_env between 1 and 5),
  rating_service smallint not null check (rating_service between 1 and 5),
  body text not null,
  images jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists reviews_restaurant_idx on reviews(restaurant_id);
create index if not exists reviews_user_idx on reviews(user_id);
create index if not exists reviews_created_idx on reviews(created_at desc);

create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists comments_restaurant_idx on comments(restaurant_id, created_at desc);

create table if not exists likes (
  review_id uuid not null references reviews(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (review_id, user_id)
);

-- Storage bucket for review images (run in Supabase Storage UI or via SQL)
insert into storage.buckets (id, name, public)
values ('review-images', 'review-images', true)
on conflict (id) do nothing;

-- Public read policy for the bucket
create policy if not exists "Public read review-images"
on storage.objects for select
using (bucket_id = 'review-images');

create policy if not exists "Anyone can upload review-images"
on storage.objects for insert
with check (bucket_id = 'review-images');
