import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { calendarMonth, formatStayDate, isUnavailableNight, moveCalendarMonth, overlapsUnavailableNights } from './booking.js'

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function AvailabilityCalendar({ today, month, onMonthChange, unavailable, disabled, selection, onSelect }) {
  const monthLabel = useId()
  const checkoutControl = useRef(null)
  const [selectingCheckout, setSelectingCheckout] = useState(false)
  const { checkIn, checkOut } = selection
  const choosingCheckout = Boolean(selectingCheckout && checkIn)
  const { label, weeks } = calendarMonth(month)

  function pickDate(date) {
    if (choosingCheckout) {
      onSelect({ checkIn, checkOut: date })
      return
    }
    onSelect({ checkIn: date, checkOut: '' })
    setSelectingCheckout(true)
    requestAnimationFrame(() => checkoutControl.current?.focus())
  }

  return (
    <div className="availability-calendar">
      {onSelect && (
        <div className="calendar-date-fields field-pair">
          <button className="calendar-date-field" type="button" aria-pressed={!choosingCheckout} disabled={disabled} onClick={() => {
            setSelectingCheckout(false)
            if (checkIn) onMonthChange(checkIn.slice(0, 7))
          }}>
            <strong>Check-in</strong><span>{checkIn ? formatStayDate(checkIn) : 'Select date'}</span>
          </button>
          <button ref={checkoutControl} className="calendar-date-field" type="button" aria-pressed={choosingCheckout} disabled={!checkIn || disabled} onClick={() => {
            setSelectingCheckout(true)
            onMonthChange((checkOut || checkIn).slice(0, 7))
          }}>
            <strong>Checkout</strong><span>{checkOut ? formatStayDate(checkOut) : 'Select date'}</span>
          </button>
        </div>
      )}
      <div className="calendar-month">
        <button type="button" aria-label="Previous month" disabled={month <= today.slice(0, 7)} onClick={() => onMonthChange(moveCalendarMonth(month, -1))}><ChevronLeft size={19} aria-hidden="true" /></button>
        <strong id={monthLabel} aria-live="polite">{label}</strong>
        <button type="button" aria-label="Next month" disabled={month === '9999-12'} onClick={() => onMonthChange(moveCalendarMonth(month, 1))}><ChevronRight size={19} aria-hidden="true" /></button>
      </div>
      <table className="calendar-days" aria-labelledby={monthLabel}>
        <thead><tr>{weekdays.map((day) => <th scope="col" key={day}><abbr title={day}>{day.slice(0, 2)}</abbr></th>)}</tr></thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week.find(Boolean)}>
              {week.map((date, weekday) => {
                if (!date) return <td key={weekdays[weekday]} />
                const past = date < today
                const taken = isUnavailableNight(date, unavailable)
                const blocked = choosingCheckout
                  ? date <= checkIn || overlapsUnavailableNights(checkIn, date, unavailable)
                  : taken || date === '9999-12-31'
                const selected = date === checkIn || date === checkOut
                const withinStay = date > checkIn && date < checkOut
                const className = ['calendar-day', past && 'is-past', taken && 'is-taken', withinStay && 'is-in-range'].filter(Boolean).join(' ')
                let dateLabel = formatStayDate(date)
                if (taken) dateLabel += choosingCheckout && !blocked ? ', unavailable night, checkout allowed' : ', unavailable'
                if (date === checkIn) dateLabel += ', selected check-in'
                if (date === checkOut) dateLabel += ', selected checkout'

                return <td key={date}>
                  {onSelect
                    ? <button type="button" className={className} aria-label={dateLabel} aria-pressed={selected} disabled={disabled || past || blocked} onClick={() => pickDate(date)}>{Number(date.slice(-2))}</button>
                    : <span className={className}>{Number(date.slice(-2))}{taken && <span className="visually-hidden"> unavailable</span>}</span>}
                </td>
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="calendar-legend"><span aria-hidden="true" /> Unavailable night</p>
    </div>
  )
}
