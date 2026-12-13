// Plain dates (`txn_date`) are 'YYYY-MM-DD' in the user's local time.
// Never build them with toISOString(): that is UTC and can shift the day in IST.

const pad = (n: number) => String(n).padStart(2, '0')

/** Local calendar date as 'YYYY-MM-DD'. */
export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayISO(now: Date = new Date()): string {
  return toISODate(now)
}

/** Parse 'YYYY-MM-DD' as a local date (midnight local time). */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y!, m! - 1, d!)
}

export function isISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  return toISODate(parseISODate(value)) === value
}

const dayFormatter = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
const dayYearFormatter = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

/** List section header: "Today", "Yesterday", "Sat, 12 Dec", or with the year if not this year. */
export function formatDayHeader(iso: string, now: Date = new Date()): string {
  const today = todayISO(now)
  const yesterday = toISODate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))
  if (iso === today) return 'Today'
  if (iso === yesterday) return 'Yesterday'
  const date = parseISODate(iso)
  return (date.getFullYear() === now.getFullYear() ? dayFormatter : dayYearFormatter).format(date)
}
