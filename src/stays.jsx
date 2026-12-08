import { ArrowLeft, ArrowRight, MapPin, Users } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { createBooking, geoapifyKey, getAddress, getListing, getUnavailableDates, listingPhotoUrls, publishListing, supabase } from './api.js'
import { AvailabilityCalendar } from './AvailabilityCalendar.jsx'
import { formatPrice, nightCount, overlapsUnavailableNights, todayInSaudiArabia, validateBooking } from './booking.js'
import { useAuth, useResource } from './shared.jsx'
import { PhotoPicker, StayGallery } from './StayPhotos.jsx'

const StayMap = lazy(() => import('./StayMap.jsx'))

function BackToStays() {
  return <Link className="back-link" to="/"><ArrowLeft size={17} aria-hidden="true" /> All stays</Link>
}

export function StayDetails() {
  const { id } = useParams()
  return <StayDetailsContent key={id} id={id} />
}

function StayDetailsContent({ id }) {
  const load = useCallback((signal) => getListing(id, signal), [id])
  const { data: stay, loading, error, retry } = useResource(load)

  return (
    <section className="frame section detail">
      <BackToStays />
      {loading && <p className="status-box" role="status">Loading the stay…</p>}
      {error && <p className="status-box" role="alert">This stay couldn’t load. <button className="text-button" onClick={retry}>Try again</button></p>}
      {!loading && !error && !stay && <h1 className="page-title">Stay not found</h1>}
      {stay && <>
        <div className="detail-heading">
          <h1 className="page-title">{stay.title}</h1>
          <p className="card-location"><MapPin size={17} aria-hidden="true" /> {stay.city}, Saudi Arabia</p>
        </div>
        <StayGallery title={stay.title} urls={listingPhotoUrls(stay)} />
        <div className="detail-content">
          {supabase ? <BookingPanel stay={stay} /> : (
            <aside className="panel booking-panel" aria-labelledby="booking-heading">
              <BookingHeading stay={stay} />
              <p className="muted">This sample stay is available to browse.</p>
            </aside>
          )}
          <div className="stay-description">
            <h2>About this stay</h2>
            <p>{stay.description}</p>
            <p className="inline-icon"><Users size={18} aria-hidden="true" /> Up to {stay.max_guests} {stay.max_guests === 1 ? 'guest' : 'guests'}</p>
            <section className="location-section">
              <h2>Location</h2>
              <p className="muted">{stay.address || `${stay.city}, Saudi Arabia`}</p>
              <Suspense fallback={<p className="status-box" role="status">Loading the map…</p>}>
                <StayMap point={stay} />
              </Suspense>
            </section>
          </div>
        </div>
      </>}
    </section>
  )
}

function BookingHeading({ stay }) {
  return <>
    <h2 id="booking-heading">Book this stay</h2>
    <p className="nightly"><strong>{formatPrice(stay.nightly_rate_halalas)}</strong> <span className="muted">/ night</span></p>
  </>
}

function BookingPanel({ stay }) {
  const { user, ready, isAdmin } = useAuth()
  const navigate = useNavigate()
  const today = todayInSaudiArabia()
  const loadAvailability = useCallback((signal) => getUnavailableDates(stay.id, signal), [stay.id])
  const { data: unavailable, loading, error: availabilityError, retry } = useResource(loadAvailability)
  const [month, setMonth] = useState(() => today.slice(0, 7))
  const [selection, setSelection] = useState({ checkIn: '', checkOut: '' })
  const [guestCount, setGuestCount] = useState('1')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const { checkIn, checkOut } = selection
  const canBook = ready && user && !isAdmin
  const nights = nightCount(checkIn, checkOut)
  const guests = Number(guestCount)

  async function submit(event) {
    event.preventDefault()
    if (!canBook || !unavailable || pending) return
    const validation = validateBooking({ checkIn, checkOut, guests }, stay.max_guests)
    setError(validation)
    if (validation) return
    if (overlapsUnavailableNights(checkIn, checkOut, unavailable)) {
      setError('Those nights are already booked. Choose different dates.')
      return
    }
    setPending(true)
    try {
      const booking = await createBooking({ listingId: stay.id, checkIn, checkOut, guests })
      navigate('/my-bookings', { state: { confirmedId: booking.id } })
    } catch (bookingError) {
      if (bookingError.code === '23P01') {
        setSelection({ checkIn: '', checkOut: '' })
        setError('Those nights are already booked. Choose different dates.')
        retry()
      }
      else if (bookingError.code === '22023') setError('Check the dates and guest count, then try again.')
      else setError('Your booking couldn’t be confirmed. Check My bookings before trying again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <aside className="panel booking-panel" aria-labelledby="booking-heading">
      <BookingHeading stay={stay} />
      <form className="form-stack" onSubmit={submit}>
        <h3 className="availability-heading">Availability</h3>
        {loading && <p className="muted" role="status">Checking availability…</p>}
        {availabilityError && <p className="status-box" role="alert">Availability couldn’t load. <button type="button" className="text-button" onClick={retry}>Try again</button></p>}
        {unavailable && <AvailabilityCalendar today={today} month={month} onMonthChange={setMonth} unavailable={unavailable} disabled={pending} selection={selection} onSelect={canBook ? (dates) => {
          setSelection(dates)
          setError('')
        } : undefined} />}
        {!ready && <p className="muted" role="status">Checking your session…</p>}
        {ready && !user && <Link className="button" to="/sign-in" state={{ backTo: `/stays/${stay.id}` }}>Sign in to book <ArrowRight size={17} aria-hidden="true" /></Link>}
        {ready && isAdmin && <p className="muted">Tourist accounts can book stays.</p>}
        {canBook && <>
          <label>Guests<input type="number" min="1" max={stay.max_guests} required disabled={pending} value={guestCount} onChange={(event) => setGuestCount(event.target.value)} /></label>
          {nights > 0 && <p className="total" aria-live="polite"><span>Total for {nights} {nights === 1 ? 'night' : 'nights'}</span><strong>{formatPrice(nights * stay.nightly_rate_halalas)}</strong></p>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button" type="submit" disabled={!unavailable || !checkOut || pending}>{pending ? 'Confirming…' : 'Confirm booking'} <ArrowRight size={17} aria-hidden="true" /></button>
        </>}
      </form>
    </aside>
  )
}

export function PublishStay() {
  const [photos, setPhotos] = useState([])
  const [point, setPoint] = useState(null)
  const [locationConfirmed, setLocationConfirmed] = useState(false)
  const [address, setAddress] = useState('')
  const [locationMessage, setLocationMessage] = useState('')
  const [lookingUp, setLookingUp] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState('')
  const lookup = useRef(null)
  const publishInProgress = useRef(false)
  const navigate = useNavigate()

  useEffect(() => () => lookup.current?.abort(), [])

  const pickLocation = useCallback((next) => {
    lookup.current?.abort()
    setPoint(next)
    setLocationConfirmed(false)
    setAddress('')
    setLocationMessage('')
    setLookingUp(false)
  }, [])

  async function confirmLocation() {
    if (!point) return
    const controller = new AbortController()
    lookup.current?.abort()
    lookup.current = controller
    setLocationConfirmed(true)
    setLookingUp(true)
    setLocationMessage('Looking up the address…')
    try {
      const found = await getAddress(point, controller.signal)
      if (controller.signal.aborted) return
      setAddress(found)
      setLocationMessage(found || 'No address was found. Your selected pin will be saved.')
    } catch {
      if (!controller.signal.aborted) {
        setAddress('')
        setLocationMessage('Address lookup is unavailable. Your selected pin will be saved.')
      }
    } finally {
      if (!controller.signal.aborted) setLookingUp(false)
    }
  }

  async function publish(event) {
    event.preventDefault()
    setError('')
    if (lookingUp || publishInProgress.current) return
    if (!locationConfirmed) {
      setError('Place a pin and select “Use this location” before publishing.')
      return
    }
    const fields = new FormData(event.currentTarget)
    const title = fields.get('title').trim()
    const description = fields.get('description').trim()
    const city = fields.get('city').trim()
    if (!title || !description || !city) {
      setError('Enter a title, description, and city.')
      return
    }
    if (!photos.length) {
      setError('Choose at least one listing photo.')
      return
    }
    publishInProgress.current = true
    setPublishing(true)
    try {
      const listing = await publishListing({
        title,
        description,
        city,
        nightly_rate_halalas: Math.round(Number(fields.get('price')) * 100),
        max_guests: Number(fields.get('guests')),
        latitude: point.latitude,
        longitude: point.longitude,
        address,
      }, photos.map(({ file }) => file))
      navigate(`/stays/${listing.id}`)
    } catch (publishError) {
      setError(publishError.message || 'The listing couldn’t be published. Try again.')
    } finally {
      publishInProgress.current = false
      setPublishing(false)
    }
  }

  return (
    <section className="frame section publish-page">
      <BackToStays />
      <h1 className="page-title">Publish a stay</h1>
      <form className="publish-grid" onSubmit={publish}>
        <div className="panel form-stack">
          <h2>Stay details</h2>
          <label>Title<input name="title" required maxLength={100} /></label>
          <label>Description<textarea name="description" required rows={4} maxLength={2000} /></label>
          <label>City<input name="city" required maxLength={80} /></label>
          <PhotoPicker photos={photos} onChange={setPhotos} disabled={publishing} />
          <div className="field-pair">
            <label>Nightly price (SAR)<input name="price" type="number" min="0.01" max="100000" step="0.01" required /></label>
            <label>Maximum guests<input name="guests" type="number" min="1" max="100" required /></label>
          </div>
        </div>
        <div className="panel form-stack">
          <h2>Location</h2>
          <p className="muted">Place a pin on the building, then use the selected location.</p>
          <Suspense fallback={<p className="status-box" role="status">Loading the map…</p>}>
            <StayMap point={point} onPick={pickLocation} />
          </Suspense>
          <button type="button" className="button button-quiet" onClick={confirmLocation} disabled={!point || lookingUp || publishing}>Use this location</button>
          {locationMessage && <p className="muted" role="status">{locationMessage}</p>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="button" disabled={!geoapifyKey || lookingUp || publishing}>{publishing ? 'Publishing…' : 'Publish listing'} <ArrowRight size={17} aria-hidden="true" /></button>
        </div>
      </form>
    </section>
  )
}
