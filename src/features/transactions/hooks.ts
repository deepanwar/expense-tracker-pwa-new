import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { invalidateMoney, qk } from '@/lib/queryKeys'
import { getTransaction, listTransactions, PAGE_SIZE, saveTransaction, softDeleteTransaction } from './api'
import type { SaveTransactionPayload } from './payload'

/** Paged list, newest first. */
export function useTransactions() {
  return useInfiniteQuery({
    queryKey: qk.transactionList(),
    queryFn: ({ pageParam }) => listTransactions(pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, _all, lastPageParam) =>
      lastPage.length === PAGE_SIZE ? lastPageParam + 1 : undefined,
  })
}

export function useTransaction(id: string) {
  return useQuery({ queryKey: qk.transaction(id), queryFn: () => getTransaction(id) })
}

export function useSaveTransaction() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: SaveTransactionPayload) => saveTransaction(payload),
    onSuccess: () => invalidateMoney(queryClient),
  })
}

export function useDeleteTransaction() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteTransaction(id),
    onSuccess: () => invalidateMoney(queryClient),
  })
}
