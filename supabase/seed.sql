-- Fictional listings for the CPIT-405 demo. Run against the demo project.
insert into public.listings (
  id, title, description, city, photo_url, nightly_rate_halalas, max_guests, latitude, longitude
) values
  (
    '0328b7ac-f581-4172-9c69-107d82564801', 'Oasis Courtyard House',
    'A quiet courtyard stay surrounded by date palms and sandstone. Spend the evening outside after a day exploring AlUla Old Town.',
    'AlUla', '/images/stay-alula.webp', 48000, 4, 26.6272, 37.9151
  ),
  (
    '0328b7ac-f581-4172-9c69-107d82564802', 'Al-Balad Heritage Flat',
    'A bright apartment with a quiet sitting area and timber latticework. Start here for a walk through the lanes of Historic Jeddah.',
    'Jeddah', '/images/stay-jeddah.webp', 39000, 3, 21.4857, 39.1864
  ),
  (
    '0328b7ac-f581-4172-9c69-107d82564803', 'Palm View Apartment',
    'A modern apartment with morning light and room to unwind. A simple base for a weekend exploring Riyadh.',
    'Riyadh', '/images/stay-riyadh.webp', 35000, 2, 24.7535, 46.6486
  )
on conflict (id) do nothing;
