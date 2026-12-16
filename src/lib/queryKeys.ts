import type { QueryClient } from '@tanstack/react-query'

// Query key factories. Add one per query; keep the first element stable so a
// whole family can be invalidated with qk.<family>Root.
export const qk = {
  profile: (userId: string) => ['profile', userId] as const,
  /** Accounts with balances (account_balances view). */
  accountBalancesRoot: ['accountBalances'] as const,
  categoriesRoot: ['categories'] as const,
  /** My groups with their members. */
  groupsRoot: ['groups'] as const,
  transactionsRoot: ['transactions'] as const,
  transactionList: (filters: object = {}) => ['transactions', 'list', filters] as const,
  transaction: (id: string) => ['transactions', 'detail', id] as const,
  memberBalancesRoot: ['memberBalances'] as const,
  /** Total spent per group. Under memberBalances, so money writes refresh it too. */
  groupSpending: (groupId: string) => ['memberBalances', 'spending', groupId] as const,
  settlementsRoot: ['settlements'] as const,
  groupSettlements: (groupId: string) => ['settlements', 'group', groupId] as const,
  recurringRoot: ['recurring'] as const,
  recurringRule: (id: string) => ['recurring', 'detail', id] as const,
  spendingRoot: ['spending'] as const,
}

/** Call after any write that moves money (transactions, settlements, recurring runs). */
export function invalidateMoney(queryClient: QueryClient) {
  return Promise.all(
    [qk.transactionsRoot, qk.accountBalancesRoot, qk.memberBalancesRoot, qk.settlementsRoot, qk.spendingRoot].map((queryKey) =>
      queryClient.invalidateQueries({ queryKey }),
    ),
  )
}
