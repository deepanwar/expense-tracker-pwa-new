// Group a newest-first list by day, with payments mixed in. Pure.

type Dated = { txn_date: string }
type Settled = { settled_on: string }

export type Day<T, S> = { date: string; txns: T[]; settlements: S[] }

/**
 * Transactions load page by page but payments load at once, so a payment older
 * than the last loaded transaction waits until the list gets there.
 */
export function groupByDay<T extends Dated, S extends Settled>(
  txns: readonly T[],
  settlements: readonly S[],
  allLoaded: boolean,
): Day<T, S>[] {
  const oldest = txns.at(-1)?.txn_date
  const days = new Map<string, Day<T, S>>()
  const day = (date: string) => {
    let d = days.get(date)
    if (!d) days.set(date, (d = { date, txns: [], settlements: [] }))
    return d
  }
  for (const t of txns) day(t.txn_date).txns.push(t)
  for (const s of settlements) {
    if (allLoaded || (oldest && s.settled_on >= oldest)) day(s.settled_on).settlements.push(s)
  }
  return [...days.values()].sort((a, b) => (a.date < b.date ? 1 : -1))
}
