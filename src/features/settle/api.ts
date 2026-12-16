import { supabase } from '@/lib/supabase'
import type { buildSettlement } from './settlement'

/** Every payment in one of my groups, between any two members, newest first. */
export async function listGroupSettlements(groupId: string) {
  const { data, error } = await supabase
    .from('settlements')
    .select('id, group_id, from_user_id, to_user_id, amount, method, payment_app, settled_on, note, created_at')
    .eq('group_id', groupId)
    .is('deleted_at', null)
    .order('settled_on', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1000)
  if (error) throw error
  return data
}

export type Settlement = Awaited<ReturnType<typeof listGroupSettlements>>[number]

export async function insertSettlement(row: ReturnType<typeof buildSettlement>): Promise<void> {
  const { error } = await supabase.from('settlements').insert(row)
  if (error) throw error
}

/** Never hard-delete (rule 3). */
export async function softDeleteSettlement(id: string): Promise<void> {
  const { error } = await supabase.from('settlements').update({ deleted_at: new Date().toISOString() }).eq('id', id)
  if (error) throw error
}

/** Every non-deleted settlement I can see (for CSV export), oldest first. */
export async function listAllSettlements() {
  const { data, error } = await supabase
    .from('settlements')
    .select('settled_on, from_user_id, to_user_id, amount, method, payment_app, note')
    .is('deleted_at', null)
    .order('settled_on')
    .order('created_at')
    .limit(10000)
  if (error) throw error
  return data
}
