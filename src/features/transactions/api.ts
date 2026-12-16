import type { Json } from '@/lib/database.types'
import { supabase } from '@/lib/supabase'
import { dbType, ilikePattern, type TxnFilters } from './filters'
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

async function fetchPage(page: number, filters: TxnFilters = {}) {
  const from = page * PAGE_SIZE
  // For the account filter, a second, filtered embed of my payer rows: a row
  // matches if its income account is mine or it has a payer row on that account.
  const select = filters.account ? `${TXN_SELECT}, by_account:transaction_payers ( transaction_id )` : TXN_SELECT
  let query = supabase
    .from('transactions')
    .select(select as typeof TXN_SELECT)
    .is('deleted_at', null)

  if (filters.from) query = query.gte('txn_date', filters.from)
  if (filters.to) query = query.lte('txn_date', filters.to)
  if (filters.type) query = query.eq('type', dbType(filters.type))
  if (filters.category) query = query.eq('category_id', filters.category)
  if (filters.group) query = query.eq('group_id', filters.group)
  if (filters.q) query = query.ilike('description', ilikePattern(filters.q))
  if (filters.account) {
    query = query
      .eq('by_account.account_id' as 'account_id', filters.account)
      .or(`account_id.eq.${filters.account},by_account.not.is.null`)
  }

  const { data, error } = await query
    .order('txn_date', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, from + PAGE_SIZE - 1)
  if (error) throw error
  return data
}

export type Transaction = Awaited<ReturnType<typeof fetchPage>>[number]

/** One page of visible, non-deleted transactions, newest first, optionally filtered. */
export async function listTransactions(page: number, filters: TxnFilters = {}): Promise<Transaction[]> {
  return fetchPage(page, filters)
}

/** Every visible, non-deleted transaction (for CSV export), oldest first. */
export async function listAllTransactions(): Promise<Transaction[]> {
  const all: Transaction[] = []
  const size = 1000
  for (let from = 0; ; from += size) {
    const { data, error } = await supabase
      .from('transactions')
      .select(TXN_SELECT)
      .is('deleted_at', null)
      .order('txn_date')
      .order('created_at')
      .range(from, from + size - 1)
    if (error) throw error
    all.push(...data)
    if (data.length < size) return all
  }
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
