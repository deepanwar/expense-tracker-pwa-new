// Rule templates are save_transaction payloads (CLAUDE.md). Pure helpers.

import type { Json } from '@/lib/database.types'
import { todayISO } from '@/lib/dates'
import type { PersonalTxnValues } from '@/features/transactions/formValues'
import type { SaveTransactionPayload } from '@/features/transactions/payload'
import { sharedValuesFromTxn, type SharedValues } from '@/features/transactions/sharedForm'

export type RuleKind = 'expense' | 'shared' | 'income'

/** What gets stored: no id. Each run replaces txn_date and adds the rule link. */
export function toTemplate(payload: SaveTransactionPayload): SaveTransactionPayload {
  const template = { ...payload }
  delete template.id
  return template
}

export function asTemplate(json: Json): SaveTransactionPayload {
  return json as unknown as SaveTransactionPayload
}

export function ruleKind(t: SaveTransactionPayload): RuleKind | null {
  if (t.type === 'group_expense') return 'shared'
  if (t.type === 'expense' || t.type === 'income') return t.type
  return null
}

export function personalValuesFromTemplate(t: SaveTransactionPayload, me: string): PersonalTxnValues {
  const type = t.type === 'income' ? 'income' : 'expense'
  return {
    type,
    amount: t.total_amount,
    description: t.description,
    categoryId: t.category_id,
    accountId:
      type === 'income' ? t.account_id : (t.payers.find((p) => p.user_id === me)?.account_id ?? null),
    date: todayISO(),
    notes: t.notes ?? '',
  }
}

export function sharedValuesFromTemplate(t: SaveTransactionPayload, me: string, memberIds: string[]): SharedValues {
  return sharedValuesFromTxn(
    {
      ...t,
      txn_date: todayISO(),
      transaction_payers: t.payers,
      transaction_splits: t.splits,
    },
    me,
    memberIds,
  )
}
