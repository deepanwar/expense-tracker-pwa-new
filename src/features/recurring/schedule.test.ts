import { describe, expect, it } from 'vitest'
import { defaultStart, describeSchedule, nextOccurrence, occurrence } from './schedule'

describe('recurring schedule', () => {
  it('matches Postgres month maths: the 31st clamps, then comes back (no drift)', () => {
    expect([0, 1, 2, 3].map((k) => occurrence('2026-01-31', 'monthly', 1, k))).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
    ])
    expect(occurrence('2028-02-29', 'yearly', 1, 1)).toBe('2029-02-28')
    expect(occurrence('2026-11-15', 'monthly', 2, 1)).toBe('2027-01-15')
  })

  it('adds days and weeks across month ends', () => {
    expect(occurrence('2026-12-30', 'daily', 1, 3)).toBe('2027-01-02')
    expect(occurrence('2026-12-25', 'weekly', 2, 1)).toBe('2027-01-08')
  })

  it('finds the next occurrence on or after a date', () => {
    expect(nextOccurrence('2026-01-01', 'monthly', 1, '2026-12-13')).toBe('2027-01-01')
    expect(nextOccurrence('2026-12-01', 'monthly', 1, '2026-12-01')).toBe('2026-12-01')
    expect(nextOccurrence('2027-03-01', 'monthly', 1, '2026-12-13')).toBe('2027-03-01')
  })

  it('starts monthly rules on the 1st', () => {
    expect(defaultStart('monthly', '2026-12-13')).toBe('2027-01-01')
    expect(defaultStart('monthly', '2026-11-01')).toBe('2026-11-01')
    expect(defaultStart('weekly', '2026-12-13')).toBe('2026-12-13')
  })

  it('describes the schedule', () => {
    expect(describeSchedule('monthly', 1)).toBe('Every month')
    expect(describeSchedule('weekly', 2)).toBe('Every 2 weeks')
  })
})

describe('rule templates', () => {
  it('strips the id and reopens a personal template in the form', async () => {
    const { toTemplate, personalValuesFromTemplate, ruleKind } = await import('./template')
    const { buildPersonalPayload } = await import('@/features/transactions/payload')
    const payload = buildPersonalPayload({
      id: 'old',
      type: 'expense',
      userId: 'me',
      amount: 50000,
      accountId: 'bank',
      categoryId: 'wifi',
      description: 'Wifi',
      date: '2026-12-01',
      notes: '',
    })
    const t = toTemplate(payload)
    expect(t.id).toBeUndefined()
    expect(ruleKind(t)).toBe('expense')
    expect(personalValuesFromTemplate(t, 'me')).toMatchObject({
      type: 'expense',
      amount: 50000,
      accountId: 'bank',
      categoryId: 'wifi',
      description: 'Wifi',
    })
  })
})
