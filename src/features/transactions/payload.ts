// Builders for the save_transaction RPC payload (see docs/DATABASE.md).
// Pure functions: no Supabase import, so they are unit-tested without env vars.

import { splitEqual, sumPaise, type Paise } from '@/lib/money'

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

export type PayerInput = { userId: string; accountId: string | null; amount: Paise }

export type SplitInput =
  | { method: 'equal'; userIds: string[] }
  | { method: 'exact'; shares: { userId: string; amount: Paise }[] }

/** What the shared (group) expense form collects. */
export type GroupExpenseInput = {
  id?: string
  /** The signed-in user: only their payer rows may carry an account (rule 4). */
  me: string
  groupId: string
  amount: Paise
  description: string
  categoryId: string | null
  date: string
  notes: string
  payers: PayerInput[]
  split: SplitInput
}

/**
 * Resolve the split into paise per person. Equal: leftover paise go to the
 * first payer if they are in the split, else the first person, so shares sum
 * exactly to the total (rule 2).
 */
export function resolveShares(total: Paise, split: SplitInput, firstPayerId?: string) {
  if (split.method === 'exact') {
    return split.shares
      .filter((s) => s.amount > 0)
      .map((s) => ({ user_id: s.userId, split_value: null, share_amount: s.amount }))
  }
  return splitEqual(total, split.userIds, firstPayerId).map((s) => ({ ...s, split_value: 1 }))
}

/** Combine payer rows for the same person and account (e.g. two rows for the same card). */
function mergePayers(me: string, payers: PayerInput[]) {
  const merged = new Map<string, { user_id: string; account_id: string | null; amount_paid: Paise }>()
  for (const p of payers) {
    if (p.amount <= 0) continue
    // Never send an account for someone else; the server keeps theirs on edit.
    const accountId = p.userId === me ? p.accountId : null
    const key = `${p.userId}|${accountId ?? ''}`
    const row = merged.get(key)
    if (row) row.amount_paid += p.amount
    else merged.set(key, { user_id: p.userId, account_id: accountId, amount_paid: p.amount })
  }
  return [...merged.values()]
}

/** Shared flat expense. Throws if payers or shares don't add up to the total. */
export function buildGroupExpensePayload(input: GroupExpenseInput): SaveTransactionPayload {
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    throw new Error('amount must be a positive integer in paise')
  }
  const payers = mergePayers(input.me, input.payers)
  const splits = resolveShares(input.amount, input.split, payers[0]?.user_id)

  const paid = sumPaise(payers.map((p) => p.amount_paid))
  const owed = sumPaise(splits.map((s) => s.share_amount))
  if (paid !== input.amount) throw new Error(`Payers add up to ${paid}, expected ${input.amount}`)
  if (owed !== input.amount) throw new Error(`Splits add up to ${owed}, expected ${input.amount}`)
  if (payers.some((p) => p.user_id === input.me && !p.account_id)) {
    throw new Error('Choose the account you paid from')
  }

  return {
    ...(input.id ? { id: input.id } : {}),
    type: 'group_expense',
    group_id: input.groupId,
    description: input.description.trim(),
    total_amount: input.amount,
    category_id: input.categoryId,
    account_id: null,
    txn_date: input.date,
    split_method: input.split.method,
    notes: input.notes.trim() || null,
    payers,
    splits,
  }
}

export type LoanDirection = 'lent' | 'borrowed'

/** What the loan form collects. */
export type LoanInput = {
  id?: string
  me: string
  /** The other person (the flatmate). */
  otherId: string
  /** The flat group (D8: loans between flatmates carry it). */
  groupId: string | null
  direction: LoanDirection
  amount: Paise
  /** My account; required when I lent (money left it). */
  accountId: string | null
  description: string
  date: string
  notes: string
}

/** Lend: I pay, the other person's share is all of it. Borrow: the reverse, no account on their row. */
export function buildLoanPayload(input: LoanInput): SaveTransactionPayload {
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    throw new Error('amount must be a positive integer in paise')
  }
  if (input.me === input.otherId) throw new Error('A loan needs two different people')
  const lent = input.direction === 'lent'
  if (lent && !input.accountId) throw new Error('Choose the account you paid from')
  const [payer, borrower] = lent ? [input.me, input.otherId] : [input.otherId, input.me]

  return {
    ...(input.id ? { id: input.id } : {}),
    type: 'loan',
    group_id: input.groupId,
    description: input.description.trim(),
    total_amount: input.amount,
    category_id: null,
    account_id: null,
    txn_date: input.date,
    split_method: 'exact',
    notes: input.notes.trim() || null,
    payers: [{ user_id: payer, account_id: lent ? input.accountId : null, amount_paid: input.amount }],
    splits: [{ user_id: borrower, split_value: null, share_amount: input.amount }],
  }
}
