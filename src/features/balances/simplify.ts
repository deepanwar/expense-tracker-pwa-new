// "Who pays whom": turn each person's net balance into the fewest payments. Pure.

import type { Paise } from '@/lib/money'

export type Net = { userId: string; net: Paise }
export type Payment = { from: string; to: string; amount: Paise }

/** Above this many people with a balance, use the simple method only (still at most n - 1 payments). */
const MAX_EXACT = 12

/**
 * The fewest payments that bring every net to 0. Splitting people into as many
 * groups that cancel out as possible saves one payment per group; inside a
 * group the biggest debtor pays the biggest creditor, again and again.
 * Sorted by user id first, so every member sees the same suggestions.
 */
export function suggestPayments(nets: readonly Net[]): Payment[] {
  const people = nets.filter((n) => n.net !== 0).toSorted((a, b) => (a.userId < b.userId ? -1 : 1))
  // Always true for a whole group; without it there is no way to settle.
  if (people.reduce((sum, p) => sum + p.net, 0) !== 0) return []
  const sets = people.length <= MAX_EXACT ? zeroSumSets(people) : [people]
  return sets.flatMap(settleSet).toSorted((a, b) => b.amount - a.amount)
}

function settleSet(people: readonly Net[]): Payment[] {
  const left = people.map((p) => ({ ...p }))
  const payments: Payment[] = []
  for (;;) {
    const debtor = left.reduce((a, b) => (b.net < a.net ? b : a))
    const creditor = left.reduce((a, b) => (b.net > a.net ? b : a))
    if (debtor.net === 0) return payments
    const amount = Math.min(-debtor.net, creditor.net)
    payments.push({ from: debtor.userId, to: creditor.userId, amount })
    debtor.net += amount
    creditor.net -= amount
  }
}

/** Split people into the most sets that each add up to 0 (bitmask search). */
function zeroSumSets(people: readonly Net[]): Net[][] {
  const n = people.length
  if (n === 0) return []
  const full = (1 << n) - 1
  const sum = new Array<number>(full + 1).fill(0)
  // best[mask]: most zero-sum sets when adding the people in `mask` one by one; last[mask]: who came last.
  const best = new Array<number>(full + 1).fill(0)
  const last = new Array<number>(full + 1).fill(0)
  for (let mask = 1; mask <= full; mask++) {
    const low = Math.trunc(Math.log2(mask & -mask))
    sum[mask] = sum[mask & (mask - 1)]! + people[low]!.net
    let top = -1
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i) && best[mask ^ (1 << i)]! > top) {
        top = best[mask ^ (1 << i)]!
        last[mask] = i
      }
    }
    best[mask] = top + (sum[mask] === 0 ? 1 : 0)
  }
  // Walk back; each time the rest adds up to 0, a set is complete.
  const sets: Net[][] = []
  let current: Net[] = []
  for (let mask = full; mask; ) {
    const i = last[mask]!
    current.push(people[i]!)
    mask ^= 1 << i
    if (sum[mask] === 0) {
      sets.push(current)
      current = []
    }
  }
  return sets
}

/** What `other` and I should pay each other: > 0 they pay me, < 0 I pay them. */
export function netWith(payments: readonly Payment[], me: string, other: string): Paise {
  let net = 0
  for (const p of payments) {
    if (p.from === other && p.to === me) net += p.amount
    if (p.from === me && p.to === other) net -= p.amount
  }
  return net
}
