# Saudi Stays

Saudi Stays is a CPIT-405 tourism project. Tourists discover sample rooms and apartments in Saudi Arabia and book an entire listing for their selected nights. An admin publishes a listing and pins its location.

## Run locally

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. With no backend configured, visitors can browse and filter three fictional sample listings. Bookings and publishing use the Supabase demo project when configured.

## Connect the demo services

1. Create a dedicated Supabase demo project. In SQL Editor, apply [the base schema](supabase/migrations/202612080001_create_stays.sql), [the photo upload and storage migration](supabase/migrations/202612080002_add_listing_photo_uploads.sql), and [the booking availability migration](supabase/migrations/202612080003_add_booking_availability.sql) in that order. Run [the sample seed](supabase/seed.sql) to populate the demo catalogue.
2. [Enable Google sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-google). In Google Cloud, use a web OAuth client with the Supabase provider callback URL and the basic identity scopes described in the guide. In Supabase Auth URL Configuration, allow your local `/sign-in` URL and the deployed `/sign-in` URL.
3. Copy [the environment template](.env.example) to `.env.local`. Set the Supabase project URL and **publishable** key. Set up a [Geoapify project](https://myprojects.geoapify.com/) and add its browser key. Restrict the Geoapify key to the permitted HTTP referrers for the local and deployed sites. Only browser credentials belong in Vite's environment. Restart Vite after an environment change.
4. Sign in with the dedicated demo admin Google account once. Find that account's Auth user ID in Supabase. Assign it the admin role from a privileged SQL Editor session using the exact user ID.

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
  || '{"role":"admin"}'::jsonb
where id = 'REPLACE_WITH_DEMO_ADMIN_USER_ID'::uuid;
```

Sign out and back in as the admin to refresh the session. Other Google accounts start as tourists.

## What to demo

1. Sign in as admin and open **Publish a stay**. Enter a nightly price and a guest limit, select up to five JPEG, PNG, or WebP photos, and choose a cover. Each photo can be up to 5 MB. Drop a pin and choose **Use this location** to call Geoapify. Publish the listing.
2. Open the listing as a tourist and check the photo thumbnails and saved pin. Sign in, select two nights and a guest count, verify the total, and confirm. Open **My bookings**.
3. Use a second tourist account to see those nights marked unavailable on the stay's calendar, then book an adjacent stay starting on the previous checkout day. Each tourist's **My bookings** shows their own reservations.
4. Sign in as the admin and open **Bookings** to see each stay, booker's name, check-in, and checkout.
5. Show the title search and city filter on a narrow screen. For the course video, explain the problem and the two roles, demonstrate both workflows, and point out the Geoapify response and database overlap rule.

The database calculates the price from the listing rate and prevents overlapping reservations for the same listing. Checkout day is excluded from the date range. The demo records reservations without charging money. The Saudi location photos in the sample catalogue are generated illustrations. New photos are served from Supabase Storage, and uploads are restricted to admins. Listings created with a single image URL continue to use that image.

## Build and publish

```sh
npm test
npm run build
```

Import the team's GitHub repository in Netlify. The checked-in Netlify settings build and serve the app with direct-link routing. Enter the same three browser environment variables for the deployed site and use its URL in Supabase and Geoapify account settings.

## Screenshots

[Desktop catalogue](screenshots/explore-desktop.png) · [Photo gallery](screenshots/gallery-desktop.png) · [Mobile gallery](screenshots/gallery-mobile.png) · [Mobile admin uploader](screenshots/admin-publish-fixture.png) · [Booking form](screenshots/booking-desktop-fixture.png)

The catalogue screenshots use the built-in examples. The gallery screenshots show photos uploaded to the Supabase demo project. The admin and booking screenshots use test responses for authentication and network requests.
