// Builders for the save_transaction RPC payload (see docs/DATABASE.md).
// Pure functions: no Supabase import, so they are unit-tested without env vars.

import type { Paise } from '@/lib/money'

export type TxnType = 'expense' | 'income' | 'group_expense' | 'loan'
export type SplitMethod = 'equal' | 'exact' | 'percent' | 'shares'

export type SaveTransactionPayload = {
  id?: string
  type: TxnType
  group_id: string | null
  description: string
  total_amount: Paise
  category_id: string | null
  /** Income only. */
  account_id: string | null
  txn_date: string
  split_method: SplitMethod | null
  notes: string | null
  payers: { user_id: string; account_id: string | null; amount_paid: Paise }[]
  splits: { user_id: string; split_value: number | null; share_amount: Paise }[]
}

/** What the personal expense/income form collects. */
export type PersonalTxnInput = {
  /** Set when editing. */
  id?: string
  type: 'expense' | 'income'
  userId: string
  amount: Paise
  accountId: string
  categoryId: string | null
  description: string
  /** 'YYYY-MM-DD', local. */
  date: string
  notes: string
}

/**
 * Personal expense: I pay the full amount from my account and my split is 100%.
 * Income: no payers or splits; the account goes on the transaction itself.
 */
export function buildPersonalPayload(input: PersonalTxnInput): SaveTransactionPayload {
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    throw new Error('amount must be a positive integer in paise')
  }
  const base = {
    ...(input.id ? { id: input.id } : {}),
    group_id: null,
    description: input.description.trim(),
    total_amount: input.amount,
    category_id: input.categoryId,
    txn_date: input.date,
    notes: input.notes.trim() || null,
  }

  if (input.type === 'income') {
    return { ...base, type: 'income', account_id: input.accountId, split_method: null, payers: [], splits: [] }
  }

  return {
    ...base,
    type: 'expense',
    account_id: null,
    split_method: 'exact',
    payers: [{ user_id: input.userId, account_id: input.accountId, amount_paid: input.amount }],
    splits: [{ user_id: input.userId, split_value: null, share_amount: input.amount }],
  }
}
