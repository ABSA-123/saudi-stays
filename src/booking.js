const saudiDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Riyadh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
const displayDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})
const displayMonth = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  month: 'long',
  year: 'numeric',
})
const amount = new Intl.NumberFormat('en-SA', {
  maximumFractionDigits: 2,
})
const millisecondsPerDay = 86_400_000

export function todayInSaudiArabia(now = new Date()) {
  const parts = Object.fromEntries(saudiDate.formatToParts(now).map(({ type, value }) => [type, value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}

export function nightCount(checkIn, checkOut) {
  return (Date.parse(checkOut) - Date.parse(checkIn)) / millisecondsPerDay
}

export function validateBooking({ checkIn, checkOut, guests }, maxGuests, today = todayInSaudiArabia()) {
  if (!checkIn || !checkOut) return 'Choose a check-in and checkout date.'
  if (checkIn < today) return 'Choose a check-in date of today or later.'
  if (!(nightCount(checkIn, checkOut) > 0)) return 'Choose a checkout date after check-in.'
  if (!Number.isInteger(guests) || guests < 1 || guests > maxGuests) {
    return `Enter between 1 and ${maxGuests} guests.`
  }
  return ''
}

export function formatPrice(halalas) {
  return `SAR ${amount.format(halalas / 100)}`
}

export function formatStayDate(date) {
  return displayDate.format(new Date(date))
}

export function moveCalendarMonth(month, offset) {
  const firstOfMonth = new Date(`${month}-01`)
  firstOfMonth.setUTCMonth(firstOfMonth.getUTCMonth() + offset)
  return firstOfMonth.toISOString().slice(0, 7)
}

export function calendarMonth(month) {
  const firstOfMonth = new Date(`${month}-01`)
  const lastOfMonth = new Date(firstOfMonth)
  lastOfMonth.setUTCMonth(lastOfMonth.getUTCMonth() + 1, 0)
  const firstWeekOffset = firstOfMonth.getUTCDay()
  const days = lastOfMonth.getUTCDate()
  const weeks = Array.from({ length: Math.ceil((firstWeekOffset + days) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const day = week * 7 + weekday - firstWeekOffset + 1
      return day < 1 || day > days ? '' : `${month}-${String(day).padStart(2, '0')}`
    }),
  )
  return { label: displayMonth.format(firstOfMonth), weeks }
}

export function isUnavailableNight(date, unavailable) {
  return unavailable.some(({ check_in, check_out }) => check_in <= date && date < check_out)
}

export function overlapsUnavailableNights(checkIn, checkOut, unavailable) {
  return unavailable.some(({ check_in, check_out }) => checkIn < check_out && checkOut > check_in)
}
