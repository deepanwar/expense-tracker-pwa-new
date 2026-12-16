import { useQuery } from '@tanstack/react-query'
import { useUser } from '@/auth/useSession'
import { qk } from '@/lib/queryKeys'
import { getGroupSpending, listMemberBalances, type MemberBalance } from './api'

/** Balances of everyone in all my groups. */
export function useMemberBalances() {
  const me = useUser().id
  return useQuery({ queryKey: [...qk.memberBalancesRoot, me], queryFn: () => listMemberBalances(me) })
}

export function useGroupSpending(groupId: string) {
  return useQuery({ queryKey: qk.groupSpending(groupId), queryFn: () => getGroupSpending(groupId) })
}

/** Everyone's net in one group. */
export function netsIn(balances: readonly MemberBalance[], groupId: string) {
  return balances.filter((b) => b.groupId === groupId)
}

/** My net in one group (null: outside any group). */
export function myNetIn(balances: readonly MemberBalance[], me: string, groupId: string | null): number {
  return balances.find((b) => b.groupId === groupId && b.userId === me)?.net ?? 0
}
