// Activity filters. They live in the URL (/transactions?from=…&category=…), D16.
// Pure: parsing and query helpers, unit-tested.

import { isISODate } from '@/lib/dates'
import type { TxnType } from './payload'

export const FILTER_TYPES = ['expense', 'shared', 'income', 'loan'] as const
export type FilterType = (typeof FILTER_TYPES)[number]

export type TxnFilters = {
  from?: string
  to?: string
  type?: FilterType
  account?: string
  category?: string
  group?: string
  q?: string
}

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
const date = (v: unknown) => (typeof v === 'string' && isISODate(v) ? v : undefined)

/** validateSearch for the Activity route: drops anything malformed. */
export function parseFilters(search: Record<string, unknown>): TxnFilters {
  const type = FILTER_TYPES.find((t) => t === search.type)
  const q = str(search.q)
  const filters: TxnFilters = {
    from: date(search.from),
    to: date(search.to),
    type,
    account: str(search.account),
    category: str(search.category),
    group: str(search.group),
    q: q?.slice(0, 100),
  }
  // Undefined keys stay out of the URL.
  return Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== undefined)) as TxnFilters
}

export function dbType(type: FilterType): TxnType {
  return type === 'shared' ? 'group_expense' : type
}

/** Escape a search term for ilike: %, _ and \ match literally. */
export function ilikePattern(term: string): string {
  return `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
}

/** How many filter chips are set (the search box is counted separately). */
export function activeFilterCount(f: TxnFilters): number {
  return [f.from || f.to, f.type, f.account, f.category, f.group].filter(Boolean).length
}

export function hasFilters(f: TxnFilters): boolean {
  return activeFilterCount(f) > 0 || !!f.q
}
