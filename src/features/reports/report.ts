// Monthly spend report from the spending_by_category view. Pure, unit-tested.
// "Spend" is my share (transaction_splits.share_amount), rule 6.

import type { Paise } from '@/lib/money'

export type Scope = 'all' | 'personal' | 'shared'

export type SpendRow = {
  month: string | null
  category_id: string | null
  is_shared: boolean | null
  spent: number | null
}

/** 'YYYY-MM-01' for the month containing a 'YYYY-MM-DD' date. */
export function monthOf(isoDate: string): string {
  return `${isoDate.slice(0, 7)}-01`
}

/** Month start shifted by n months. */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number)
  const total = y! * 12 + (m! - 1) + n
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}-01`
}

/** Last day of the month, 'YYYY-MM-DD'. */
export function monthEnd(month: string): string {
  const [y, m] = month.split('-').map(Number)
  const last = new Date(Date.UTC(y!, m!, 0)).getUTCDate()
  return `${month.slice(0, 8)}${String(last).padStart(2, '0')}`
}

const monthFormatter = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const shortMonthFormatter = new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' })

export function formatMonth(month: string): string {
  return monthFormatter.format(new Date(`${month}T00:00:00Z`))
}

export function formatShortMonth(month: string): string {
  return shortMonthFormatter.format(new Date(`${month}T00:00:00Z`))
}

const inScope = (row: SpendRow, scope: Scope) =>
  scope === 'all' || (scope === 'shared' ? row.is_shared === true : row.is_shared !== true)

export type CategorySpend = { categoryId: string | null; spent: Paise; share: number }

export function summarize(rows: readonly SpendRow[], month: string, scope: Scope) {
  const totals = new Map<string | null, Paise>()
  let total = 0
  let prevTotal = 0
  const prev = addMonths(month, -1)
  for (const row of rows) {
    if (!inScope(row, scope)) continue
    const spent = row.spent ?? 0
    if (row.month === prev) prevTotal += spent
    if (row.month !== month) continue
    total += spent
    totals.set(row.category_id, (totals.get(row.category_id) ?? 0) + spent)
  }
  const byCategory: CategorySpend[] = [...totals]
    .filter(([, spent]) => spent > 0)
    .map(([categoryId, spent]) => ({ categoryId, spent, share: total > 0 ? spent / total : 0 }))
    .sort((a, b) => b.spent - a.spent)
  return { total, prevTotal, byCategory }
}

/** Change against the previous month; pct is null when there is nothing to compare with. */
export function compare(total: Paise, prevTotal: Paise) {
  const diff = total - prevTotal
  return { diff, pct: prevTotal > 0 ? diff / prevTotal : null }
}
