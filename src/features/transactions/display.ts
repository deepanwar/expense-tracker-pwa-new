// How a transaction reads from the signed-in user's point of view. Pure.

import type { Paise } from '@/lib/money'
import type { TxnType } from './payload'

export type TxnForDisplay = {
  type: TxnType
  total_amount: Paise
  /** Income account (transactions.account_id). */
  account_id: string | null
  transaction_payers: { user_id: string; account_id: string | null; amount_paid: Paise }[]
  transaction_splits: { user_id: string; share_amount: Paise }[]
}

/**
 * Signed amount for lists, from my side:
 * income +total; expense / shared expense -(my share); loan 0 (see describeLoan).
 */
export function myAmount(txn: TxnForDisplay, me: string): Paise {
  if (txn.type === 'income') return txn.total_amount
  // A loan is not spending: it moves the balance with the other person, not my totals.
  if (txn.type === 'loan') return 0
  const share = txn.transaction_splits.find((s) => s.user_id === me)?.share_amount ?? 0
  return -share
}

/** The account the money moved through for me: my payer row, or the income account. */
export function myAccountId(txn: TxnForDisplay, me: string): string | null {
  if (txn.type === 'income') return txn.account_id
  return txn.transaction_payers.find((p) => p.user_id === me && p.account_id)?.account_id ?? null
}

/** Expense or income of one person (no group, no other people). */
export function isPersonal(txn: { type: TxnType }): txn is { type: 'expense' | 'income' } {
  return txn.type === 'expense' || txn.type === 'income'
}

/**
 * One line for a shared bill, from my side, e.g.
 * "Rahul paid ₹1,200 · you owe ₹600" or "You paid ₹1,200 · you lent ₹600".
 * Accounts of other people are never shown (rule 4).
 */
export function describeShared(
  txn: TxnForDisplay,
  me: string,
  nameOf: (userId: string) => string,
  format: (paise: Paise) => string,
): string {
  const paidBy = new Map<string, Paise>()
  for (const p of txn.transaction_payers) paidBy.set(p.user_id, (paidBy.get(p.user_id) ?? 0) + p.amount_paid)

  const payers = [...paidBy.keys()]
  const who =
    payers.length === 1
      ? `${payers[0] === me ? 'You' : nameOf(payers[0]!)} paid ${format(txn.total_amount)}`
      : `${payers.map((u) => (u === me ? 'You' : nameOf(u))).join(' & ')} paid`

  const myShare = txn.transaction_splits.find((s) => s.user_id === me)?.share_amount ?? 0
  if (!paidBy.has(me) && myShare === 0) return `${who} · you’re not in this one`
  const net = (paidBy.get(me) ?? 0) - myShare
  const mine = net > 0 ? `you lent ${format(net)}` : net < 0 ? `you owe ${format(-net)}` : 'settled'
  return `${who} · ${mine}`
}

/** "You lent Rahul ₹500" / "Rahul lent you ₹500" / "Rahul lent Amit ₹500" (others in my group). */
export function describeLoan(
  txn: TxnForDisplay,
  me: string,
  nameOf: (userId: string) => string,
  format: (paise: Paise) => string,
): string {
  const lender = txn.transaction_payers[0]?.user_id
  const borrower = txn.transaction_splits[0]?.user_id
  const amount = format(txn.total_amount)
  const from = lender === me ? 'You' : lender ? nameOf(lender) : 'Someone'
  const to = borrower === me ? 'you' : borrower ? nameOf(borrower) : 'someone'
  return `${from} lent ${to} ${amount}`
}
