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
