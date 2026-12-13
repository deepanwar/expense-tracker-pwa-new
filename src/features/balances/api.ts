import { supabase } from '@/lib/supabase'

/**
 * My net balance from the member_balances view: > 0 means others owe me.
 * Sums my flat row and the group_id NULL row (D8 puts flatmate loans on the
 * flat, so the NULL row is normally only net-zero personal expenses).
 */
export async function getMyNet(me: string): Promise<number> {
  const { data, error } = await supabase.from('member_balances').select('group_id, net').eq('user_id', me)
  if (error) throw error
  return data.reduce((sum, row) => sum + (row.net ?? 0), 0)
}
