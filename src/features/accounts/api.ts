import type { Paise } from '@/lib/money'
import { supabase } from '@/lib/supabase'
import type { AccountType } from './accountTypes'

export type Account = {
  id: string
  name: string
  type: AccountType
  opening_balance: Paise
  /** Current balance from the account_balances view. */
  balance: Paise
  is_archived: boolean
}

export type AccountInput = {
  name: string
  type: AccountType
  opening_balance: Paise
  is_archived: boolean
}

/**
 * My accounts with live balances. RLS limits both queries to the signed-in user.
 * The account_balances view only has the computed balance, so the account
 * fields (incl. opening_balance) come from the accounts table.
 */
export async function listAccounts(): Promise<Account[]> {
  const [accounts, balances] = await Promise.all([
    supabase.from('accounts').select('id, name, type, opening_balance, is_archived').order('name'),
    supabase.from('account_balances').select('account_id, balance'),
  ])
  if (accounts.error) throw accounts.error
  if (balances.error) throw balances.error
  const balanceById = new Map(balances.data.map((b) => [b.account_id, b.balance]))
  return accounts.data.map((a) => ({ ...a, balance: balanceById.get(a.id) ?? a.opening_balance }))
}

export async function createAccount(userId: string, input: AccountInput): Promise<void> {
  const { error } = await supabase.from('accounts').insert({ ...input, user_id: userId })
  if (error) throw error
}

export async function updateAccount(id: string, input: AccountInput): Promise<void> {
  const { error } = await supabase.from('accounts').update(input).eq('id', id)
  if (error) throw error
}
