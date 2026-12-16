import { describe, expect, it } from 'vitest'
import { netWith, suggestPayments, type Net } from './simplify'

const nets = (o: Record<string, number>): Net[] => Object.entries(o).map(([userId, net]) => ({ userId, net }))

function leftover(start: Net[]) {
  const left = new Map(start.map((n) => [n.userId, n.net]))
  for (const p of suggestPayments(start)) {
    expect(p.amount).toBeGreaterThan(0)
    left.set(p.from, left.get(p.from)! + p.amount)
    left.set(p.to, left.get(p.to)! - p.amount)
  }
  return [...left.values()].filter((v) => v !== 0)
}

describe('suggestPayments', () => {
  it('two people: one payment', () => {
    expect(suggestPayments(nets({ me: 60000, mate: -60000 }))).toEqual([{ from: 'mate', to: 'me', amount: 60000 }])
    expect(suggestPayments(nets({ me: 0, mate: 0 }))).toEqual([])
    expect(suggestPayments([])).toEqual([])
  })

  it('four people: clears every balance', () => {
    expect(suggestPayments(nets({ me: 3000, rahul: 1000, amit: -1500, neha: -2500 }))).toEqual([
      { from: 'neha', to: 'me', amount: 2500 },
      { from: 'amit', to: 'rahul', amount: 1000 },
      { from: 'amit', to: 'me', amount: 500 },
    ])
  })

  it('finds pairs that cancel out, which biggest-first alone misses', () => {
    // Biggest-first needs 4 payments; {a,d,e} and {b,c} cancel out on their own.
    expect(suggestPayments(nets({ a: 6, b: 5, c: -5, d: -3, e: -3 }))).toHaveLength(3)
    expect(suggestPayments(nets({ a: 5, b: 4, c: 3, d: -6, e: -6 }))).toHaveLength(4)
  })

  it('is the same for every member, whatever order the rows come in', () => {
    const rows = nets({ a: 500, b: 500, c: -500, d: -500 })
    expect(suggestPayments(rows.toReversed())).toEqual(suggestPayments(rows))
  })

  it('always settles everyone, also in big groups', () => {
    for (const n of [3, 7, 12, 20]) {
      const rows = Array.from({ length: n - 1 }, (_, i) => ({ userId: `u${i}`, net: ((i * 7919) % 1000) - 480 }))
      rows.push({ userId: 'z', net: -rows.reduce((s, r) => s + r.net, 0) })
      expect(leftover(rows)).toEqual([])
      expect(suggestPayments(rows).length).toBeLessThan(n)
    }
  })

  it('suggests nothing when the balances do not add up', () => {
    expect(suggestPayments(nets({ a: 5 }))).toEqual([])
  })

  it('reads my side with one person', () => {
    const payments = suggestPayments(nets({ me: 3000, rahul: 1000, amit: -1500, neha: -2500 }))
    expect(netWith(payments, 'me', 'amit')).toBe(500)
    expect(netWith(payments, 'amit', 'me')).toBe(-500)
    expect(netWith(payments, 'me', 'rahul')).toBe(0)
  })
})
