// Small date helpers. Dates are stored as 'YYYY-MM-DD' strings and
// date-times as ISO strings, so they survive localStorage unchanged.

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function toISODate(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseDate(iso) {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(d, n) {
  const r = new Date(d)
  r.setDate(r.getDate() + n)
  return r
}

/** Monday of the week that contains d. */
export function startOfWeek(d) {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const dow = r.getDay() // 0 = Sunday
  const diff = dow === 0 ? -6 : 1 - dow
  return addDays(r, diff)
}

/** Today's date (from the device clock), at midnight. */
export function realToday() {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

/**
 * Monday of the teaching week to show. On a weekend there are no classes,
 * so the timetable shows the coming week instead of the one just ended.
 */
export function teachingWeekStart(d) {
  if (d.getDay() === 6) return startOfWeek(addDays(d, 2))
  if (d.getDay() === 0) return startOfWeek(addDays(d, 1))
  return startOfWeek(d)
}

export function weekdayIndex(dayName) {
  return WEEKDAYS.indexOf(dayName) // 0 = Monday
}

export function fmtDay(iso) {
  const d = parseDate(iso)
  return `${SHORT_DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`
}

export function fmtDateLong(iso) {
  const d = parseDate(iso)
  return `${SHORT_DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

export function fmtDateTime(isoDateTime) {
  const d = new Date(isoDateTime)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${hh}:${mm}`
}

export function timeAgo(isoDateTime) {
  const diff = (Date.now() - new Date(isoDateTime).getTime()) / 1000
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`
  const days = Math.floor(diff / 86400)
  return days === 1 ? 'yesterday' : `${days} days ago`
}

/** '10:00' + 2 hours = '12:00' */
export function addHours(time, hours) {
  const [h, m] = time.split(':').map(Number)
  return `${String(h + hours).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function daysUntil(iso, today) {
  return Math.round((parseDate(iso) - today) / 86400000)
}
