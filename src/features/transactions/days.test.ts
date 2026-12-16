import { describe, expect, it } from 'vitest'
import { groupByDay } from './days'

const txns = [{ txn_date: '2026-12-10' }, { txn_date: '2026-12-10' }, { txn_date: '2026-12-05' }]
const paid = [{ settled_on: '2026-12-11' }, { settled_on: '2026-12-05' }, { settled_on: '2026-12-01' }]

describe('groupByDay', () => {
  it('mixes payments in, newest day first', () => {
    const days = groupByDay(txns, paid, true)
    expect(days.map((d) => [d.date, d.txns.length, d.settlements.length])).toEqual([
      ['2026-12-11', 0, 1],
      ['2026-12-10', 2, 0],
      ['2026-12-05', 1, 1],
      ['2026-12-01', 0, 1],
    ])
  })

  it('holds back payments older than the loaded transactions', () => {
    expect(groupByDay(txns, paid, false).map((d) => d.date)).toEqual(['2026-12-11', '2026-12-10', '2026-12-05'])
    expect(groupByDay([], paid, false)).toEqual([])
  })
})
