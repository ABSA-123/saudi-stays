import { createClient } from '@supabase/supabase-js'
import { isSupportedPhoto, PHOTO_EXTENSIONS, photoSelectionError } from './photos.js'
import { sampleStays } from './sample-stays.js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

export const supabase = supabaseUrl && supabaseKey
  ? createClient(supabaseUrl, supabaseKey, { auth: { flowType: 'pkce' } })
  : null

export const geoapifyKey = import.meta.env.VITE_GEOAPIFY_KEY?.trim()
const listingFields = 'id,title,description,city,photo_url,nightly_rate_halalas,max_guests,latitude,longitude,address'
const listingPhotoBucket = 'listing-photos'

export async function getListings(signal) {
  if (!supabase) return sampleStays
  const { data, error } = await supabase
    .from('listings').select(listingFields).order('created_at', { ascending: false }).abortSignal(signal)
  if (error) throw error
  return data
}

export async function getListing(id, signal) {
  if (!supabase) return sampleStays.find((listing) => listing.id === id) ?? null
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) return null
  const { data, error } = await supabase
    .from('listings').select(`${listingFields},photo_paths`).eq('id', id).abortSignal(signal).maybeSingle()
  if (error) throw error
  return data
}

export function listingPhotoUrls(stay) {
  if (!supabase || !stay.photo_paths?.length) return [stay.photo_url]
  const bucket = supabase.storage.from(listingPhotoBucket)
  return stay.photo_paths.map((path) => bucket.getPublicUrl(path).data.publicUrl)
}

export async function publishListing(listing, photos) {
  const selectionProblem = photoSelectionError(photos)
  if (selectionProblem) throw new Error(selectionProblem)
  const contents = await Promise.all(photos.map(isSupportedPhoto))
  if (contents.includes(false)) throw new Error('One or more files aren’t valid JPEG, PNG, or WebP photos.')

  const bucket = supabase.storage.from(listingPhotoBucket)
  const folder = crypto.randomUUID()
  const paths = photos.map((file, index) => `${folder}/${index + 1}.${PHOTO_EXTENSIONS[file.type]}`)
  const uploads = await Promise.allSettled(photos.map((file, index) => bucket.upload(paths[index], file, {
    upsert: false,
    contentType: file.type,
    cacheControl: '3600',
  })))

  const failedUpload = uploads.some((result) => result.status === 'rejected' || result.value.error)
  if (failedUpload) {
    await bucket.remove(paths).catch(() => {})
    throw new Error('One or more photos couldn’t upload. Your selections are still here. Try publishing again.')
  }

  const coverUrl = bucket.getPublicUrl(paths[0]).data.publicUrl
  const { data, error, status } = await supabase.from('listings').insert({
    ...listing,
    photo_url: coverUrl,
    photo_paths: paths,
  }).select('id').single()
  if (!error) return data

  if (!status || status >= 500) {
    const found = await supabase.from('listings').select('id').eq('photo_url', coverUrl).maybeSingle()
    if (found.data) return found.data
    if (found.error) throw new Error('Publishing couldn’t be confirmed. Check the stay list before trying again.')
  }

  await bucket.remove(paths).catch(() => {})
  throw new Error('The listing couldn’t be published. Your details and photos are still here. Try again.')
}

export async function createBooking({ listingId, checkIn, checkOut, guests }) {
  const { data, error } = await supabase.from('bookings').insert({
    listing_id: listingId,
    check_in: checkIn,
    check_out: checkOut,
    guests,
  }).select('id,total_halalas').single()
  if (error) throw error
  return data
}

export async function getBookings(signal) {
  const { data, error } = await supabase.from('bookings')
    .select('id,listing_id,check_in,check_out,guests,total_halalas,listings(title,city,photo_url)')
    .order('created_at', { ascending: false })
    .abortSignal(signal)
  if (error) throw error
  return data
}

export async function getUnavailableDates(listingId, signal) {
  const { data, error } = await supabase.rpc('get_unavailable_dates', { stay_id: listingId }).abortSignal(signal)
  if (error) throw error
  return data
}

export async function getAdminBookings(signal) {
  const pageSize = 100
  const bookings = []
  let page
  do {
    const offset = bookings.length
    const { data, error } = await supabase.rpc('get_admin_bookings')
      .order('check_in', { ascending: false }).order('id', { ascending: false })
      .range(offset, offset + pageSize - 1).abortSignal(signal)
    if (error) throw error
    page = data
    bookings.push(...page)
  } while (page.length === pageSize)
  return bookings
}

export async function getAddress({ latitude, longitude }, signal) {
  const url = new URL('https://api.geoapify.com/v1/geocode/reverse')
  url.search = new URLSearchParams({ lat: latitude, lon: longitude, format: 'json', apiKey: geoapifyKey })
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error('Address lookup failed')
  const { results } = await response.json()
  return results?.[0]?.formatted ?? ''
}
