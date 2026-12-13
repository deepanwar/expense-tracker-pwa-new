import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { invalidateMoney, qk } from '@/lib/queryKeys'
import { insertSettlement, listSettlements, softDeleteSettlement } from './api'

export function useSettlements() {
  return useQuery({ queryKey: qk.settlementsRoot, queryFn: listSettlements })
}

export function useRecordSettlement() {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn: insertSettlement, onSuccess: () => invalidateMoney(queryClient) })
}

export function useDeleteSettlement() {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn: softDeleteSettlement, onSuccess: () => invalidateMoney(queryClient) })
}
