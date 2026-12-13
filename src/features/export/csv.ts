// CSV export (backup). Built client-side; pure and unit-tested.
// Amounts are rupees with 2 decimals (no ₹, no commas) so spreadsheets read them as numbers.

import { toRupeeString, type Paise } from '@/lib/money'

type Cell = string | number | null | undefined

/** A text cell. Formula-like text (=, +, -, @) gets a leading ' so spreadsheets don't run it. */
export const text = (v: string | null | undefined): string => (v && /^[=+\-@\t\r]/.test(v) ? `'${v}` : (v ?? ''))
export const rupees = (p: Paise | null | undefined): string => (p == null ? '' : toRupeeString(p))

function escape(cell: Cell): string {
  const s = cell == null ? '' : String(cell)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** RFC 4180 CSV with CRLF line ends and a UTF-8 BOM (so Excel shows ₹ and names correctly). */
export function toCsv(header: string[], rows: Cell[][]): string {
  return '﻿' + [header, ...rows].map((r) => r.map(escape).join(',')).join('\r\n') + '\r\n'
}

type ExportTxn = {
  txn_date: string
  type: string
  description: string
  category_id: string | null
  account_id: string | null
  total_amount: Paise
  notes: string | null
  transaction_payers: { user_id: string; account_id: string | null; amount_paid: Paise }[]
  transaction_splits: { user_id: string; share_amount: Paise }[]
}

const TYPE_LABELS: Record<string, string> = {
  expense: 'Expense',
  income: 'Income',
  group_expense: 'Shared expense',
  loan: 'Loan',
}

/**
 * One row per transaction, from my side: what I paid (and from which of my
 * accounts), my share, and the net (paid − share; > 0 means others owe me).
 */
export function transactionsCsv(
  txns: readonly ExportTxn[],
  me: string,
  nameOf: (userId: string) => string,
  categoryName: (id: string) => string | undefined,
  accountName: (id: string) => string | undefined,
): string {
  const header = [
    'Date',
    'Type',
    'Description',
    'Category',
    'Total',
    'I paid',
    'My share',
    'Net',
    'My account',
    'Paid by',
    'Notes',
  ]
  const rows = txns.map((t) => {
    const income = t.type === 'income'
    const myRows = t.transaction_payers.filter((p) => p.user_id === me)
    const paid = income ? 0 : myRows.reduce((s, p) => s + p.amount_paid, 0)
    const share = income ? 0 : (t.transaction_splits.find((s) => s.user_id === me)?.share_amount ?? 0)
    const accountIds = income ? [t.account_id] : myRows.map((p) => p.account_id)
    const accounts = accountIds.flatMap((id) => (id ? [accountName(id) ?? ''] : [])).filter(Boolean)
    const payers = [...new Set(t.transaction_payers.map((p) => p.user_id))].map((u) => (u === me ? 'Me' : nameOf(u)))
    return [
      t.txn_date,
      TYPE_LABELS[t.type] ?? t.type,
      text(t.description),
      text(t.category_id ? (categoryName(t.category_id) ?? '') : ''),
      rupees(t.total_amount),
      rupees(paid),
      rupees(share),
      rupees(paid - share),
      text(accounts.join('; ')),
      text(payers.join('; ')),
      text(t.notes),
    ]
  })
  return toCsv(header, rows)
}

type ExportSettlement = {
  settled_on: string
  from_user_id: string
  to_user_id: string
  amount: Paise
  method: string
  payment_app: string | null
  note: string | null
}

export function settlementsCsv(
  settlements: readonly ExportSettlement[],
  me: string,
  nameOf: (userId: string) => string,
): string {
  const who = (u: string) => (u === me ? 'Me' : nameOf(u))
  return toCsv(
    ['Date', 'From', 'To', 'Amount', 'Method', 'App', 'Note'],
    settlements.map((s) => [
      s.settled_on,
      text(who(s.from_user_id)),
      text(who(s.to_user_id)),
      rupees(s.amount),
      s.method,
      text(s.payment_app),
      text(s.note),
    ]),
  )
}
