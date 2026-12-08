import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatPrice, nightCount, todayInSaudiArabia, validateBooking } from '../src/booking.js'

test('uses the Saudi calendar day across the UTC date boundary', () => {
  assert.equal(todayInSaudiArabia(new Date('2026-12-08T21:30:00Z')), '2026-12-09')
})

test('counts booked nights without including checkout day', () => {
  assert.equal(nightCount('2026-12-31', '2027-01-02'), 2)
  assert.equal(nightCount('2028-02-28', '2028-03-01'), 2)
})

test('validates date order, Saudi today, and the listing maximum', () => {
  const today = '2026-12-09'
  const input = { checkIn: today, checkOut: '2026-12-11', guests: 3 }
  assert.equal(validateBooking(input, 3, today), '')
  assert.match(validateBooking({ ...input, checkOut: '' }, 3, today), /choose/i)
  assert.match(validateBooking({ ...input, checkOut: today }, 3, today), /after/)
  assert.match(validateBooking({ ...input, checkIn: '2026-12-08' }, 3, today), /today/)
  assert.match(validateBooking({ ...input, guests: 4 }, 3, today), /1 and 3/)
  assert.match(validateBooking({ ...input, guests: 1.5 }, 3, today), /1 and 3/)
})

test('formats prices from exact halala amounts', () => {
  assert.equal(formatPrice(48000 * 2), 'SAR 960')
  assert.equal(formatPrice(24950), 'SAR 249.5')
})
