import { supabase } from '@/lib/supabase'

export type MemberBalance = { groupId: string | null; userId: string; net: number }

/**
 * Nets from the member_balances view (rule 5): > 0 means the others owe this
 * person. Every member of my groups, plus my own rows without a group.
 */
export async function listMemberBalances(me: string): Promise<MemberBalance[]> {
  const { data, error } = await supabase
    .from('member_balances')
    .select('group_id, user_id, net')
    .or(`group_id.not.is.null,user_id.eq.${me}`)
  if (error) throw error
  return data.flatMap((r) => (r.user_id ? [{ groupId: r.group_id, userId: r.user_id, net: r.net ?? 0 }] : []))
}

/** userId -> their share of everything spent in the group. */
export async function getGroupSpending(groupId: string): Promise<Map<string, number>> {
  const { data, error } = await supabase.from('group_spending').select('user_id, spent').eq('group_id', groupId)
  if (error) throw error
  return new Map(data.flatMap((r) => (r.user_id ? [[r.user_id, r.spent ?? 0] as const] : [])))
}
