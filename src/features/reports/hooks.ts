import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useUser } from '@/auth/useSession'
import { qk } from '@/lib/queryKeys'
import { getSpending } from './api'

export function useSpending(month: string) {
  const me = useUser().id
  return useQuery({
    queryKey: [...qk.spendingRoot, me, month],
    queryFn: () => getSpending(me, month),
    // Keep last month on screen while the next one loads.
    placeholderData: keepPreviousData,
  })
}
