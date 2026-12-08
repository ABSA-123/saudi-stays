begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-photos', 'listing-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

alter table public.listings
  add column photo_paths text[] not null default '{}',
  add constraint listing_photo_count check (
    cardinality(photo_paths) = 0 or (
      cardinality(photo_paths) between 1 and 5
      and array_ndims(photo_paths) = 1
      and array_lower(photo_paths, 1) = 1
    )
  );

grant select (photo_paths), insert (photo_paths) on public.listings to authenticated;
grant select (photo_paths) on public.listings to anon;

create policy "Admins upload their listing photos" on storage.objects
for insert to authenticated with check (
  bucket_id = 'listing-photos'
  and owner_id = (select auth.uid()::text)
  and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  and name ~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/[1-5]\.(jpg|png|webp)$'
);

create policy "Admins can access their uploaded photo records" on storage.objects
for select to authenticated using (
  bucket_id = 'listing-photos'
  and owner_id = (select auth.uid()::text)
  and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

create policy "Admins can clean up their unpublished listing photos" on storage.objects
for delete to authenticated using (
  bucket_id = 'listing-photos'
  and owner_id = (select auth.uid()::text)
  and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  and not exists (
    select 1 from public.listings
    where photo_paths @> array[storage.objects.name]
  )
);

create function public.check_uploaded_listing_photos() returns trigger
language plpgsql
set search_path = ''
as $$
declare
  cover_suffix text;
  uploaded_count integer;
begin
  if cardinality(new.photo_paths) = 0 then
    return new;
  end if;

  select count(*) into uploaded_count
  from storage.objects as object
  where object.bucket_id = 'listing-photos'
    and object.name = any(new.photo_paths)
    and object.owner_id = (select auth.uid()::text);

  cover_suffix := '/storage/v1/object/public/listing-photos/' || new.photo_paths[1];
  if uploaded_count <> cardinality(new.photo_paths)
    or right(new.photo_url, char_length(cover_suffix)) is distinct from cover_suffix then
    raise exception 'Invalid listing photos or cover' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger check_uploaded_listing_photos
before insert or update of photo_paths, photo_url on public.listings
for each row execute function public.check_uploaded_listing_photos();

revoke all on function public.check_uploaded_listing_photos() from public, anon, authenticated;

commit;
