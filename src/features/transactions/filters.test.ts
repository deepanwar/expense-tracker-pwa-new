import { describe, expect, it } from 'vitest'
import { activeFilterCount, dbType, hasFilters, ilikePattern, parseFilters } from './filters'

describe('activity filters', () => {
  it('parses the URL search and drops bad values', () => {
    expect(
      parseFilters({ from: '2026-12-01', to: '2026-13-40', type: 'shared', q: '  milk ', account: '', extra: 1 }),
    ).toEqual({ from: '2026-12-01', type: 'shared', q: 'milk' })
    expect(parseFilters({ type: 'transfer' })).toEqual({})
  })

  it('maps the shared type and escapes search wildcards', () => {
    expect(dbType('shared')).toBe('group_expense')
    expect(dbType('loan')).toBe('loan')
    expect(ilikePattern('50%_off\\')).toBe('%50\\%\\_off\\\\%')
  })

  it('counts active filters', () => {
    expect(activeFilterCount({ from: '2026-12-01', to: '2026-12-31', category: 'x' })).toBe(2)
    expect(hasFilters({})).toBe(false)
    expect(hasFilters({ q: 'rent' })).toBe(true)
  })
})
