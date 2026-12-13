import { describe, expect, it } from 'vitest'
import { addMonths, compare, formatMonth, monthEnd, monthOf, summarize } from './report'

const rows = [
  { month: '2026-12-01', category_id: 'rent', is_shared: true, spent: 1500000 },
  { month: '2026-12-01', category_id: 'food', is_shared: false, spent: 300000 },
  { month: '2026-12-01', category_id: 'food', is_shared: true, spent: 100000 },
  { month: '2026-12-01', category_id: null, is_shared: false, spent: 50000 },
  { month: '2026-11-01', category_id: 'rent', is_shared: true, spent: 1500000 },
  { month: '2026-11-01', category_id: 'food', is_shared: false, spent: 200000 },
  { month: '2026-10-01', category_id: 'food', is_shared: false, spent: 999 },
]

describe('report', () => {
  it('month helpers', () => {
    expect(monthOf('2026-12-13')).toBe('2026-12-01')
    expect(addMonths('2026-12-01', 1)).toBe('2027-01-01')
    expect(addMonths('2026-01-01', -1)).toBe('2025-12-01')
    expect(monthEnd('2028-02-01')).toBe('2028-02-29')
    expect(formatMonth('2026-12-01')).toBe('December 2026')
  })

  it('sums my share by category, largest first, with the previous month', () => {
    const r = summarize(rows, '2026-12-01', 'all')
    expect(r.total).toBe(1950000)
    expect(r.prevTotal).toBe(1700000)
    expect(r.byCategory.map((c) => [c.categoryId, c.spent])).toEqual([
      ['rent', 1500000],
      ['food', 400000],
      [null, 50000],
    ])
    expect(r.byCategory[0]!.share).toBeCloseTo(1500000 / 1950000)
  })

  it('filters personal and shared', () => {
    expect(summarize(rows, '2026-12-01', 'personal').total).toBe(350000)
    expect(summarize(rows, '2026-12-01', 'shared').total).toBe(1600000)
    expect(summarize(rows, '2026-12-01', 'shared').prevTotal).toBe(1500000)
  })

  it('compares with the previous month', () => {
    expect(compare(1100, 1000)).toEqual({ diff: 100, pct: 0.1 })
    expect(compare(500, 0)).toEqual({ diff: 500, pct: null })
  })
})
