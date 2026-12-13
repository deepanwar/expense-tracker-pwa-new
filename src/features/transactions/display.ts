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
 * income +total; expense / shared expense -(my share). Loans and shared bills
 * get their own wording in Phase 4–5; until then, my share (0 if I have none).
 */
export function myAmount(txn: TxnForDisplay, me: string): Paise {
  if (txn.type === 'income') return txn.total_amount
  const share = txn.transaction_splits.find((s) => s.user_id === me)?.share_amount ?? 0
  return -share
}

/** The account the money moved through for me: my payer row, or the income account. */
export function myAccountId(txn: TxnForDisplay, me: string): string | null {
  if (txn.type === 'income') return txn.account_id
  return txn.transaction_payers.find((p) => p.user_id === me && p.account_id)?.account_id ?? null
}

/** Phase 3 edits only personal transactions I own; shared ones come in Phase 4. */
export function isPersonal(txn: { type: TxnType }): txn is { type: 'expense' | 'income' } {
  return txn.type === 'expense' || txn.type === 'income'
}
