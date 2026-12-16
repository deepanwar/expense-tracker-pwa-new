// Settlement rows: build and describe. Pure.

import type { Paise } from '@/lib/money'

export type SettlementMethod = 'cash' | 'upi' | 'bank_transfer' | 'other'

export const METHOD_LABELS: Record<SettlementMethod, string> = {
  upi: 'UPI',
  cash: 'Cash',
  bank_transfer: 'Bank transfer',
  other: 'Other',
}

export type SettlementInput = {
  /** Generated before opening a UPI link, so it can be the UPI `tr` reference. */
  id?: string
  me: string
  otherId: string
  groupId: string | null
  /** Did I pay the other person, or did they pay me? */
  iPaid: boolean
  amount: Paise
  /** My account: where the money left (I paid) or arrived (I received). */
  accountId: string | null
  method: SettlementMethod
  paymentApp?: string | null
  date: string
  note: string
}

/** Insert row for `settlements`. Only my side carries an account (rule 4). */
export function buildSettlement(input: SettlementInput) {
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    throw new Error('amount must be a positive integer in paise')
  }
  if (input.me === input.otherId) throw new Error('A settlement needs two different people')
  return {
    ...(input.id ? { id: input.id } : {}),
    group_id: input.groupId,
    from_user_id: input.iPaid ? input.me : input.otherId,
    to_user_id: input.iPaid ? input.otherId : input.me,
    amount: input.amount,
    from_account_id: input.iPaid ? input.accountId : null,
    to_account_id: input.iPaid ? null : input.accountId,
    method: input.method,
    payment_app: input.method === 'upi' ? (input.paymentApp ?? null) : null,
    settled_on: input.date,
    note: input.note.trim() || null,
  }
}

/** "You paid Rahul ₹600" / "Rahul paid you ₹600" / "Neha paid Rahul ₹600" (others in my group). */
export function describeSettlement(
  s: { from_user_id: string; to_user_id: string; amount: Paise },
  me: string,
  nameOf: (userId: string) => string,
  format: (paise: Paise) => string,
): string {
  const from = s.from_user_id === me ? 'You' : nameOf(s.from_user_id)
  const to = s.to_user_id === me ? 'you' : nameOf(s.to_user_id)
  return `${from} paid ${to} ${format(s.amount)}`
}

/** Headline for what one other person and I should pay each other (> 0: they pay me). */
export function balanceHeadline(net: Paise, otherName: string, format: (paise: Paise) => string): string {
  if (net > 0) return `${otherName} owes you ${format(net)}`
  if (net < 0) return `You owe ${otherName} ${format(-net)}`
  return `Nothing to settle with ${otherName}`
}

/** UPI payment note for a group. Plain ASCII only: some UPI apps reject other characters. */
export function settleNote(groupName: string): string {
  const name = groupName.replace(/[^a-zA-Z0-9]+/g, ' ').trim().slice(0, 30)
  return `${name} settle up`.trim()
}
