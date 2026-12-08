begin;

create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;
set local search_path = public, extensions, pg_catalog;

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  title text not null check (char_length(btrim(title)) between 1 and 100),
  description text not null check (char_length(btrim(description)) between 1 and 2000),
  city text not null check (char_length(btrim(city)) between 1 and 80),
  photo_url text not null check (
    char_length(photo_url) <= 2048
    and (photo_url ~ '^https://[^[:space:]]+$' or photo_url ~ '^/images/stay-(alula|jeddah|riyadh)\.webp$')
  ),
  nightly_rate_halalas integer not null check (nightly_rate_halalas between 1 and 10000000),
  max_guests integer not null check (max_guests between 1 and 100),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  address text not null default '' check (char_length(address) <= 500)
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete restrict,
  tourist_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  check_in date not null,
  check_out date not null,
  guests integer not null check (guests >= 1),
  nightly_rate_halalas integer not null check (nightly_rate_halalas >= 1),
  total_halalas bigint not null check (total_halalas >= 1),
  created_at timestamptz not null default now(),
  constraint booking_date_order check (check_out > check_in and check_out <= date '9999-12-31'),
  constraint booking_dates_do_not_overlap exclude using gist (
    listing_id with =,
    daterange(check_in, check_out, '[)') with &&
  )
);

create index bookings_tourist_history_idx on public.bookings (tourist_id, created_at desc);

create function public.prepare_booking() returns trigger
language plpgsql
set search_path = ''
as $$
declare
  stay record;
begin
  if new.check_in is null or new.check_out is null
    or new.check_in < timezone('Asia/Riyadh', now())::date
    or new.check_out <= new.check_in
    or new.check_out > date '9999-12-31' then
    raise exception 'Invalid booking dates' using errcode = '22023';
  end if;

  select listing.nightly_rate_halalas, listing.max_guests into stay
  from public.listings as listing where listing.id = new.listing_id;

  if not found then
    raise exception 'Listing is unavailable' using errcode = '22023';
  end if;

  if new.guests is null or new.guests < 1 or new.guests > stay.max_guests then
    raise exception 'Invalid guest count' using errcode = '22023';
  end if;

  new.nightly_rate_halalas := stay.nightly_rate_halalas;
  new.total_halalas := new.nightly_rate_halalas::bigint * (new.check_out - new.check_in);
  return new;
end;
$$;

create trigger prepare_booking before insert on public.bookings
for each row execute function public.prepare_booking();

alter table public.listings enable row level security;
alter table public.bookings enable row level security;

revoke all on public.listings, public.bookings from public, anon, authenticated;
revoke all on function public.prepare_booking() from public, anon, authenticated;

grant select (
  id, created_at, title, description, city, photo_url, nightly_rate_halalas,
  max_guests, latitude, longitude, address
) on public.listings to anon, authenticated;
grant insert (
  title, description, city, photo_url, nightly_rate_halalas,
  max_guests, latitude, longitude, address
) on public.listings to authenticated;
grant select (
  id, listing_id, check_in, check_out, guests, nightly_rate_halalas, total_halalas, created_at
) on public.bookings to authenticated;
grant insert (listing_id, check_in, check_out, guests) on public.bookings to authenticated;

create policy "Anyone can browse listings" on public.listings
for select to anon, authenticated using (true);

create policy "Admins publish listings" on public.listings
for insert to authenticated with check (
  (select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin'
  and created_by = (select auth.uid())
  and photo_url like 'https://%'
);

create policy "Tourists read their own bookings" on public.bookings
for select to authenticated using (tourist_id = (select auth.uid()));

create policy "Tourists book for their own account" on public.bookings
for insert to authenticated with check (
  tourist_id = (select auth.uid())
  and ((select auth.jwt()) -> 'app_metadata' ->> 'role') is distinct from 'admin'
);

commit;
