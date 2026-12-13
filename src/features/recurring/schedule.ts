// Recurring schedule maths. Mirrors run_due_recurring() (migration 0003):
// occurrence k = start_on + k * interval, with Postgres month arithmetic
// (Jan 31 + 1 month = Feb 28, + 2 months = Mar 31). Pure, unit-tested.

export type Frequency = 'daily' | 'weekly' | 'monthly' | 'yearly'

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`

function parts(isoDate: string) {
  const [y, m, d] = isoDate.split('-').map(Number)
  return { y: y!, m: m! - 1, d: d! }
}

const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate()

/** The k-th occurrence (k = 0 is the start date). */
export function occurrence(startOn: string, freq: Frequency, every: number, k: number): string {
  const { y, m, d } = parts(startOn)
  if (freq === 'daily' || freq === 'weekly') {
    const days = k * every * (freq === 'weekly' ? 7 : 1)
    const t = new Date(Date.UTC(y, m, d + days))
    return iso(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate())
  }
  const months = k * every * (freq === 'yearly' ? 12 : 1)
  const total = y * 12 + m + months
  const ny = Math.floor(total / 12)
  const nm = total % 12
  return iso(ny, nm, Math.min(d, daysInMonth(ny, nm)))
}

/** First occurrence on or after `from` (and never before the start). */
export function nextOccurrence(startOn: string, freq: Frequency, every: number, from: string): string {
  let k = 0
  let date = startOn
  while (date < from) {
    k += 1
    date = occurrence(startOn, freq, every, k)
  }
  return date
}

/** Monthly rules start on the 1st (CLAUDE.md rule 7): today if it is the 1st, else next month's 1st. */
export function defaultStart(freq: Frequency, today: string): string {
  if (freq !== 'monthly') return today
  const { y, m, d } = parts(today)
  if (d === 1) return today
  return m === 11 ? iso(y + 1, 0, 1) : iso(y, m + 1, 1)
}

const UNIT: Record<Frequency, [string, string]> = {
  daily: ['day', 'days'],
  weekly: ['week', 'weeks'],
  monthly: ['month', 'months'],
  yearly: ['year', 'years'],
}

/** "Every month", "Every 2 weeks". */
export function describeSchedule(freq: Frequency, every: number): string {
  const [one, many] = UNIT[freq]
  return every === 1 ? `Every ${one}` : `Every ${every} ${many}`
}
