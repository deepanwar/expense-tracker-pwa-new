import type { Json } from '@/lib/database.types'
import { supabase } from '@/lib/supabase'
import type { SaveTransactionPayload } from './payload'

export const PAGE_SIZE = 30

// Payers and splits come embedded (RLS applies to them too). Other people's
// payer rows never carry an account (rule 4), so nothing private leaks.
const TXN_SELECT = `
  id, type, group_id, description, total_amount, category_id, account_id,
  txn_date, split_method, notes, created_by, created_at,
  transaction_payers ( user_id, account_id, amount_paid ),
  transaction_splits ( user_id, split_value, share_amount )
` as const

async function fetchPage(page: number) {
  const from = page * PAGE_SIZE
  const { data, error } = await supabase
    .from('transactions')
    .select(TXN_SELECT)
    .is('deleted_at', null)
    .order('txn_date', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, from + PAGE_SIZE - 1)
  if (error) throw error
  return data
}

export type Transaction = Awaited<ReturnType<typeof fetchPage>>[number]

/** One page of visible, non-deleted transactions, newest first. */
export async function listTransactions(page: number): Promise<Transaction[]> {
  return fetchPage(page)
}

/** A single non-deleted transaction, or null if it is gone or not visible. */
export async function getTransaction(id: string): Promise<Transaction | null> {
  const { data, error } = await supabase
    .from('transactions')
    .select(TXN_SELECT)
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle()
  if (error) throw error
  return data
}

/** The only write path for expenses, income and loans. Returns the transaction id. */
export async function saveTransaction(payload: SaveTransactionPayload): Promise<string> {
  const { data, error } = await supabase.rpc('save_transaction', { p: payload as unknown as Json })
  if (error) throw error
  return data
}

/** Soft delete (rule 3): there is no DELETE on transactions. */
export async function softDeleteTransaction(id: string): Promise<void> {
  const { error } = await supabase.from('transactions').update({ deleted_at: new Date().toISOString() }).eq('id', id)
  if (error) throw error
}
