import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { invalidateMoney, qk } from '@/lib/queryKeys'
import { insertSettlement, listGroupSettlements, softDeleteSettlement } from './api'

export function useGroupSettlements(groupId: string) {
  return useQuery({ queryKey: qk.groupSettlements(groupId), queryFn: () => listGroupSettlements(groupId) })
}

export function useRecordSettlement() {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn: insertSettlement, onSuccess: () => invalidateMoney(queryClient) })
}

export function useDeleteSettlement() {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn: softDeleteSettlement, onSuccess: () => invalidateMoney(queryClient) })
}
