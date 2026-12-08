import { ArrowRight, CalendarDays, MapPin } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { getAdminBookings, getBookings, supabase } from './api.js'
import { formatPrice, formatStayDate, nightCount } from './booking.js'
import { useAuth, useResource } from './shared.jsx'

const intendedPageKey = 'saudi-stays:sign-in-return'

function returnPage(path) {
  return typeof path === 'string' &&
    (/^\/stays\/[a-f0-9-]{36}$/i.test(path) || ['/account', '/admin/listings/new', '/admin/bookings', '/my-bookings'].includes(path))
    ? path : '/'
}

export function SignIn() {
  const { user, ready } = useAuth()
  const location = useLocation()
  const [backTo] = useState(() => returnPage(location.state?.backTo ?? sessionStorage.getItem(intendedPageKey)))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (user) sessionStorage.removeItem(intendedPageKey)
  }, [user])

  async function startSignIn() {
    setPending(true)
    setError('')
    try {
      sessionStorage.setItem(intendedPageKey, backTo)
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/sign-in` },
      })
      if (authError) throw authError
    } catch {
      setError('Sign-in couldn’t start. Please try again.')
      setPending(false)
    }
  }

  if (user) return <Navigate replace to={backTo} />
  const callbackFailed = new URLSearchParams(location.search).has('error')
    || new URLSearchParams(location.hash.slice(1)).has('error')

  return (
    <section className="frame section narrow">
      <h1 className="page-title">Sign in</h1>
      <p className="muted">Use your Google account to book a stay and see your reservations.</p>
      {(error || callbackFailed) && <p className="form-error" role="alert">{error || 'Google sign-in couldn’t finish. Please try again.'}</p>}
      {supabase
        ? <button className="button" onClick={startSignIn} disabled={!ready || pending}>{pending ? 'Opening Google…' : 'Continue with Google'} <ArrowRight size={18} aria-hidden="true" /></button>
        : <p className="status-box">Sign-in opens once the demo backend is connected.</p>}
      <p><Link className="text-link" to="/">Back to stays</Link></p>
    </section>
  )
}

export function Account() {
  const { user } = useAuth()
  const [name, setName] = useState(user.user_metadata?.display_name ?? user.user_metadata?.full_name ?? '')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [signedOut, setSignedOut] = useState(false)

  async function save(event) {
    event.preventDefault()
    if (!name.trim()) {
      setMessage('')
      setError('Enter a display name.')
      return
    }
    setMessage('')
    setError('')
    setPending(true)
    try {
      const { error: updateError } = await supabase.auth.updateUser({ data: { display_name: name.trim() } })
      if (updateError) throw updateError
      setMessage('Display name saved.')
    } catch {
      setError('Your display name couldn’t be saved. Try again.')
    } finally {
      setPending(false)
    }
  }

  async function signOut() {
    setError('')
    setMessage('')
    setPending(true)
    try {
      const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' })
      if (signOutError) throw signOutError
      setSignedOut(true)
    } catch {
      setError('You couldn’t sign out. Try again.')
      setPending(false)
    }
  }

  if (signedOut) return <Navigate replace to="/" />
  return (
    <section className="frame section narrow">
      <h1 className="page-title">Your account</h1>
      <p className="muted">{user.email}</p>
      <form className="panel form-stack" onSubmit={save}>
        <label>Display name<input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></label>
        {message && <p role="status">{message}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions">
          <button className="button" type="submit" disabled={pending}>Save name</button>
          <button className="button button-quiet" type="button" onClick={signOut} disabled={pending}>Sign out</button>
        </div>
      </form>
    </section>
  )
}

export function MyBookings() {
  const { data, error, loading, retry } = useResource(getBookings)
  const { state } = useLocation()
  const confirmation = state?.confirmedId

  return (
    <section className="frame section">
      <h1 className="page-title">My bookings</h1>
      {confirmation && <p className="status-box success" role="status">Your stay is confirmed.</p>}
      {loading && <p className="status-box" role="status">Loading your bookings…</p>}
      {error && <p className="status-box" role="alert">Bookings couldn’t load. <button className="text-button" onClick={retry}>Try again</button></p>}
      {data?.length > 0 && (
        <ul className="booking-list">
          {data.map((booking) => {
            const { id, listing_id: listingId, check_in: checkIn, check_out: checkOut, guests, total_halalas: total, listings: stay } = booking
            const nights = nightCount(checkIn, checkOut)
            return (
              <li className="reservation" key={id}>
                <img src={stay.photo_url} alt="" />
                <div>
                  <p className="card-location"><MapPin size={14} aria-hidden="true" /> {stay.city}</p>
                  <h2><Link to={`/stays/${listingId}`}>{stay.title}</Link></h2>
                  <p><CalendarDays size={16} aria-hidden="true" /> {formatStayDate(checkIn)} – {formatStayDate(checkOut)}</p>
                  <p className="muted">{nights} {nights === 1 ? 'night' : 'nights'} · {guests} {guests === 1 ? 'guest' : 'guests'}</p>
                </div>
                <strong className="reservation-total">{formatPrice(total)}</strong>
              </li>
            )
          })}
        </ul>
      )}
      {data?.length === 0 && <p className="status-box">You haven’t booked a stay yet. <Link className="text-link" to="/">Explore stays</Link></p>}
    </section>
  )
}

export function AdminBookings() {
  const { data, error, loading, retry } = useResource(getAdminBookings)

  return (
    <section className="frame section">
      <h1 className="page-title">Bookings</h1>
      {loading && <p className="status-box" role="status">Loading bookings…</p>}
      {error && <p className="status-box" role="alert">Bookings couldn’t load. <button className="text-button" onClick={retry}>Try again</button></p>}
      {data?.length > 0 && (
        <ul className="booking-list admin-booking-list">
          {data.map(({ id, stay_title: title, booked_by: name, check_in: checkIn, check_out: checkOut }) => (
            <li className="panel" key={id}>
              <dl className="admin-booking">
                <div><dt>Stay</dt><dd><strong>{title}</strong></dd></div>
                <div><dt>Booked by</dt><dd>{name || 'Name unavailable'}</dd></div>
                <div><dt>Check-in</dt><dd><time dateTime={checkIn}>{formatStayDate(checkIn)}</time></dd></div>
                <div><dt>Checkout</dt><dd><time dateTime={checkOut}>{formatStayDate(checkOut)}</time></dd></div>
              </dl>
            </li>
          ))}
        </ul>
      )}
      {data?.length === 0 && <p className="status-box">There are no bookings yet.</p>}
    </section>
  )
}
