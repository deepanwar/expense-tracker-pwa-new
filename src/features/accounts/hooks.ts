import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useUser } from '@/auth/useSession'
import { qk } from '@/lib/queryKeys'
import { createAccount, listAccounts, updateAccount, type AccountInput } from './api'

/** All my accounts (archived included) with balances, sorted by name. */
export function useAccounts() {
  return useQuery({ queryKey: qk.accountBalancesRoot, queryFn: listAccounts })
}

/** Create (no id) or update (with id) an account. */
export function useSaveAccount() {
  const user = useUser()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: AccountInput }) =>
      id ? updateAccount(id, input) : createAccount(user.id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.accountBalancesRoot }),
  })
}

/** True once accounts loaded and I have no active one. */
export function useHasNoAccounts() {
  const accounts = useAccounts()
  return accounts.isSuccess && !accounts.data.some((a) => !a.is_archived)
}
