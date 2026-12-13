import { useQuery } from '@tanstack/react-query'
import { useUser } from '@/auth/useSession'
import { useMyGroup } from '@/features/group/hooks'
import { qk } from '@/lib/queryKeys'
import { getMyNet } from './api'

export function useMyNet() {
  const me = useUser().id
  return useQuery({ queryKey: [...qk.memberBalancesRoot, me], queryFn: () => getMyNet(me) })
}

/** The other person in the flat (MVP: two people), or undefined. */
export function useFlatmate() {
  const me = useUser().id
  const group = useMyGroup()
  return { group, mate: group.data?.members.find((m) => m.id !== me) }
}
