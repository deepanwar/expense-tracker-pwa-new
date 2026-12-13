import { describe, expect, it } from 'vitest'
import { formatDayHeader, isISODate, parseISODate, toISODate, todayISO } from './dates'

describe('toISODate / todayISO', () => {
  it('uses local date parts, not UTC', () => {
    // 00:30 local on 1 Jan: toISOString() could give 31 Dec in UTC+5:30.
    expect(toISODate(new Date(2027, 0, 1, 0, 30))).toBe('2027-01-01')
    expect(todayISO(new Date(2026, 11, 13, 23, 59))).toBe('2026-12-13')
  })

  it('round-trips with parseISODate', () => {
    expect(toISODate(parseISODate('2026-02-28'))).toBe('2026-02-28')
  })
})

describe('isISODate', () => {
  it.each(['2026-12-13', '2024-02-29'])('accepts %s', (v) => expect(isISODate(v)).toBe(true))
  it.each(['', '2026-13-01', '2025-02-29', '13-12-2026', '2026-1-1'])('rejects %j', (v) =>
    expect(isISODate(v)).toBe(false),
  )
})

describe('formatDayHeader', () => {
  const now = new Date(2026, 11, 13, 10)
  it('names today and yesterday', () => {
    expect(formatDayHeader('2026-12-13', now)).toBe('Today')
    expect(formatDayHeader('2026-12-12', now)).toBe('Yesterday')
  })

  it('shows weekday and date, adding the year only for other years', () => {
    expect(formatDayHeader('2026-12-01', now)).toMatch(/Tue.*1.*Dec/)
    expect(formatDayHeader('2026-12-01', now)).not.toMatch(/2026/)
    expect(formatDayHeader('2025-12-01', now)).toMatch(/2025/)
  })
})
