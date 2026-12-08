import { ArrowUpRight, MapPin, Mountain, Search, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { getListings, supabase } from './api.js'
import { formatPrice } from './booking.js'
import { Account, AdminBookings, MyBookings, SignIn } from './account.jsx'
import { StayDetails, PublishStay } from './stays.jsx'
import { AuthProvider, useAuth, useResource } from './shared.jsx'

function Layout() {
  const { user, isAdmin } = useAuth()
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="site">
      <a href="#main" className="skip-link">Skip to content</a>
      <header className="masthead">
        <div className="frame nav">
          <Link className="brand" to="/" aria-label="Saudi Stays home">
            <span className="brand-mark"><Mountain size={22} aria-hidden="true" /></span>
            Saudi Stays
          </Link>
          <nav aria-label="Main navigation">
            <NavLink to="/" end>Explore</NavLink>
            {user && !isAdmin && <NavLink to="/my-bookings">My bookings</NavLink>}
            {isAdmin && <NavLink to="/admin/listings/new">Publish a stay</NavLink>}
            {isAdmin && <NavLink to="/admin/bookings">Bookings</NavLink>}
            {user
              ? <NavLink className="nav-account" to="/account">Account</NavLink>
              : <NavLink className="nav-account" to="/sign-in">Sign in</NavLink>}
          </nav>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Explore />} />
          <Route path="/stays/:id" element={<StayDetails />} />
          <Route path="/sign-in" element={<SignIn />} />
          <Route path="/account" element={<Protected><Account /></Protected>} />
          <Route path="/my-bookings" element={<Protected role="tourist"><MyBookings /></Protected>} />
          <Route path="/admin/listings/new" element={<Protected role="admin"><PublishStay /></Protected>} />
          <Route path="/admin/bookings" element={<Protected role="admin"><AdminBookings /></Protected>} />
          <Route path="*" element={<PageMessage title="Page not found" text="This page may have moved." />} />
        </Routes>
      </main>
      <footer className="footer">
        <div className="frame footer-inner">
          <Link className="footer-brand" to="/">Saudi Stays</Link>
          <span>CPIT-405 class project</span>
        </div>
      </footer>
    </div>
  )
}

function Explore() {
  const { data: stays, loading, error, retry } = useResource(getListings)
  const [query, setQuery] = useState('')
  const [city, setCity] = useState('')
  const cities = [...new Set(stays?.map((stay) => stay.city) ?? [])].sort((a, b) => a.localeCompare(b))
  const filtered = stays?.filter((stay) =>
    stay.title.toLowerCase().includes(query.trim().toLowerCase()) && (!city || stay.city === city),
  ) ?? []

  return (
    <div className="frame explore">
      <section className="hero" aria-labelledby="welcome-title">
        <div className="hero-copy">
          <h1 id="welcome-title">Find your stay<br />in Saudi Arabia.</h1>
          <p>Explore local rooms and apartments, from the sandstone of AlUla to the streets of Jeddah and Riyadh.</p>
          <a className="button button-light" href="#stays">Explore stays <ArrowUpRight size={17} aria-hidden="true" /></a>
        </div>
        <p className="hero-place"><MapPin size={15} aria-hidden="true" /> AlUla, Saudi Arabia</p>
      </section>

      <section className="catalog" id="stays" aria-labelledby="stays-title">
        <div className="catalog-toolbar">
          <div>
            <h2 id="stays-title">{supabase ? 'Explore stays' : 'Explore sample stays'}</h2>
            {!loading && !error && (
              <p className="muted catalog-count" aria-live="polite">
                {filtered.length} {filtered.length === 1 ? 'stay' : 'stays'}{city ? ` in ${city}` : ''}
              </p>
            )}
          </div>
          <div className="filters" role="search" aria-label="Find a stay">
            <label className="search-field">
              <Search size={18} aria-hidden="true" />
              <span className="visually-hidden">Search stays</span>
              <input type="search" placeholder="Search by name" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
            <label>
              <span className="visually-hidden">Filter by city</span>
              <select value={city} onChange={(event) => setCity(event.target.value)}>
                <option value="">All cities</option>
                {cities.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </label>
          </div>
        </div>
        {loading && <p className="status-box" role="status">Loading stays…</p>}
        {error && <p className="status-box" role="alert">Stays couldn’t load. <button className="text-button" onClick={retry}>Try again</button></p>}
        {!loading && !error && (
          filtered.length
            ? <ul className="stay-grid">{filtered.map((stay) => <StayCard key={stay.id} stay={stay} />)}</ul>
            : <p className="status-box">{stays?.length ? 'No stays match your search.' : 'There are no published stays yet.'}</p>
        )}
      </section>
    </div>
  )
}

function StayCard({ stay }) {
  return (
    <li>
      <Link className="stay-card" to={`/stays/${stay.id}`}>
        <div className="card-image"><img src={stay.photo_url} alt="" loading="lazy" /></div>
        <div className="card-body">
          <span className="card-location"><MapPin size={14} aria-hidden="true" />{stay.city}</span>
          <h3>{stay.title}</h3>
          <div className="card-meta">
            <span><Users size={16} aria-hidden="true" /> Up to {stay.max_guests} {stay.max_guests === 1 ? 'guest' : 'guests'}</span>
            <span><strong>{formatPrice(stay.nightly_rate_halalas)}</strong> <span className="unit">/ night</span></span>
          </div>
        </div>
      </Link>
    </li>
  )
}

function Protected({ role, children }) {
  const { user, isAdmin, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <div className="frame section" role="status">Checking your session…</div>
  if (!user) return <Navigate replace to="/sign-in" state={{ backTo: location.pathname }} />
  if ((role === 'admin' && !isAdmin) || (role === 'tourist' && isAdmin)) {
    return <PageMessage title="This page is restricted" text="Your account can’t access this page." />
  }
  return children
}

function PageMessage({ title, text }) {
  return (
    <div className="frame section">
      <h1 className="page-title">{title}</h1>
      <p className="muted">{text}</p>
      <Link className="button" to="/">Explore stays</Link>
    </div>
  )
}

export default function App() {
  return <AuthProvider><Layout /></AuthProvider>
}
