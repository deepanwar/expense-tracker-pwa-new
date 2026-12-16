// State of the shared (group) expense form and how it maps to the payload input.
// Pure: unit-tested without Supabase.

import { todayISO } from '@/lib/dates'
import { paiseToInput, parseRupees, splitEqual, sumPaise, type Paise } from '@/lib/money'
import type { TxnForDisplay } from './display'
import type { PersonalTxnValues } from './formValues'
import type { PayerInput, SplitInput } from './payload'

export type PayerRow = { key: string; userId: string; accountId: string | null; text: string }

export type SharedValues = {
  amountText: string
  description: string
  categoryId: string | null
  date: string
  notes: string
  /** A member id when one person paid it all, or 'multiple'. */
  paidBy: string
  /** My account, when I paid it all. */
  accountId: string | null
  /** Used when paidBy is 'multiple'. Several rows for me = several of my accounts. */
  payerRows: PayerRow[]
  splitMethod: 'equal' | 'exact'
  /** Who shares an equal split. */
  equalIds: string[]
  /** userId -> typed amount, for an exact split. */
  exactText: Record<string, string>
}

export const newRowKey = () => crypto.randomUUID()

const rowsFor = (memberIds: readonly string[]): PayerRow[] =>
  memberIds.map((userId) => ({ key: newRowKey(), userId, accountId: null, text: '' }))

/** Me first, then the others in their given order. */
export function orderMembers(me: string, memberIds: readonly string[]): string[] {
  return [me, ...memberIds.filter((id) => id !== me)]
}

export function emptySharedValues(me: string, memberIds: readonly string[]): SharedValues {
  const ids = orderMembers(me, memberIds)
  return {
    amountText: '',
    description: '',
    categoryId: null,
    date: todayISO(),
    notes: '',
    paidBy: me,
    accountId: null,
    payerRows: rowsFor(ids),
    splitMethod: 'equal',
    equalIds: ids,
    exactText: {},
  }
}

/** Turn a personal expense into a shared one: I paid it all, split equally until changed. */
export function sharedValuesFromPersonal(p: PersonalTxnValues, me: string, memberIds: readonly string[]): SharedValues {
  return {
    ...emptySharedValues(me, memberIds),
    amountText: p.amount ? paiseToInput(p.amount) : '',
    description: p.description,
    categoryId: p.categoryId,
    accountId: p.accountId,
    date: p.date,
    notes: p.notes,
  }
}

/** The form moved to another group: keep the bill's details, start payers and split over for its members. */
export function switchGroup(v: SharedValues, me: string, memberIds: readonly string[]): SharedValues {
  const fresh = emptySharedValues(me, memberIds)
  return {
    ...v,
    paidBy: v.paidBy !== 'multiple' && memberIds.includes(v.paidBy) ? v.paidBy : me,
    payerRows: fresh.payerRows,
    equalIds: fresh.equalIds,
    exactText: {},
  }
}

type SharedTxn = TxnForDisplay & {
  description: string
  category_id: string | null
  txn_date: string
  notes: string | null
  split_method: string | null
}

/**
 * Form state for editing a saved bill. People on the bill who have since left
 * the group still get a row, so the totals stay as saved.
 */
export function sharedValuesFromTxn(txn: SharedTxn, me: string, memberIds: readonly string[]): SharedValues {
  const onBill = [...txn.transaction_payers.map((p) => p.user_id), ...txn.transaction_splits.map((s) => s.user_id)]
  const ids = orderMembers(me, [...new Set([...memberIds, ...onBill])])
  const payerIds = [...new Set(txn.transaction_payers.map((p) => p.user_id))]
  const single = txn.transaction_payers.length === 1 ? txn.transaction_payers[0]! : null

  const payerRows: PayerRow[] = ids.flatMap((userId) => {
    const rows = txn.transaction_payers.filter((p) => p.user_id === userId)
    if (rows.length === 0) return [{ key: newRowKey(), userId, accountId: null, text: '' }]
    return rows.map((p) => ({
      key: newRowKey(),
      userId,
      accountId: userId === me ? p.account_id : null,
      text: paiseToInput(p.amount_paid),
    }))
  })

  const equal = txn.split_method === 'equal'
  return {
    amountText: paiseToInput(txn.total_amount),
    description: txn.description,
    categoryId: txn.category_id,
    date: txn.txn_date,
    notes: txn.notes ?? '',
    paidBy: single && payerIds.length === 1 ? single.user_id : 'multiple',
    accountId: single?.user_id === me ? single.account_id : null,
    payerRows,
    // Percent and shares bills (not made by this app) open as exact amounts.
    splitMethod: equal ? 'equal' : 'exact',
    equalIds: equal ? ids.filter((id) => txn.transaction_splits.some((s) => s.user_id === id)) : ids,
    exactText: equal
      ? {}
      : Object.fromEntries(txn.transaction_splits.map((s) => [s.user_id, paiseToInput(s.share_amount)])),
  }
}

const paise = (text: string | undefined) => (text ? (parseRupees(text) ?? 0) : 0)

export function payersOf(v: SharedValues, me: string, amount: Paise): PayerInput[] {
  if (v.paidBy !== 'multiple') {
    return [{ userId: v.paidBy, accountId: v.paidBy === me ? v.accountId : null, amount }]
  }
  return v.payerRows.map((r) => ({ userId: r.userId, accountId: r.accountId, amount: paise(r.text) }))
}

export function splitOf(v: SharedValues, memberIds: readonly string[]): SplitInput {
  if (v.splitMethod === 'equal') return { method: 'equal', userIds: memberIds.filter((id) => v.equalIds.includes(id)) }
  return { method: 'exact', shares: memberIds.map((userId) => ({ userId, amount: paise(v.exactText[userId]) })) }
}

/** Totals for the live "₹X left" lines. */
export function sharedTotals(v: SharedValues, me: string, memberIds: readonly string[], amount: Paise) {
  const payers = payersOf(v, me, amount)
  const split = splitOf(v, memberIds)
  const paid = sumPaise(payers.map((p) => p.amount))
  const owed =
    split.method === 'equal' ? (split.userIds.length > 0 ? amount : 0) : sumPaise(split.shares.map((s) => s.amount))
  // Equal-split preview, leftover paise to the first payer (same rule as the payload).
  const firstPayer = payers.find((p) => p.amount > 0)?.userId
  const equalShares =
    split.method === 'equal' && split.userIds.length > 0
      ? new Map(splitEqual(amount, split.userIds, firstPayer).map((s) => [s.user_id, s.share_amount]))
      : new Map<string, Paise>()
  return { paid, owed, equalShares }
}
