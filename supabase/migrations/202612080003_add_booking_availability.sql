begin;

create function public.get_unavailable_dates(stay_id uuid) returns jsonb
language sql stable security definer
set search_path = ''
as $$
  with current_day as (
    select timezone('Asia/Riyadh', now())::date as today
  ), occupied as (
    select range_agg(daterange(b.check_in, b.check_out, '[)') * daterange(d.today, null, '[)')) as periods
    from public.bookings as b
    cross join current_day as d
    where b.listing_id = stay_id
      and daterange(b.check_in, b.check_out, '[)') && daterange(d.today, null, '[)')
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'check_in', lower(nights), 'check_out', upper(nights)
  ) order by lower(nights)), '[]'::jsonb)
  from occupied, unnest(occupied.periods) as taken(nights);
$$;

create function public.get_admin_bookings()
returns table (id uuid, stay_title text, check_in date, check_out date, booked_by text)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'Admin access is required' using errcode = '42501';
  end if;

  return query
  select b.id, l.title, b.check_in, b.check_out, coalesce(
    case when jsonb_typeof(u.raw_user_meta_data -> 'display_name') = 'string'
      then nullif(btrim(u.raw_user_meta_data ->> 'display_name'), '') end,
    case when jsonb_typeof(u.raw_user_meta_data -> 'full_name') = 'string'
      then nullif(btrim(u.raw_user_meta_data ->> 'full_name'), '') end,
    case when jsonb_typeof(u.raw_user_meta_data -> 'name') = 'string'
      then nullif(btrim(u.raw_user_meta_data ->> 'name'), '') end
  )
  from public.bookings as b
  join public.listings as l on l.id = b.listing_id
  join auth.users as u on u.id = b.tourist_id;
end;
$$;

revoke all on function public.get_unavailable_dates(uuid), public.get_admin_bookings() from public, anon, authenticated;
grant execute on function public.get_unavailable_dates(uuid) to anon, authenticated;
grant execute on function public.get_admin_bookings() to authenticated;

commit;
