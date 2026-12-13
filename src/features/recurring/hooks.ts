import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { toast } from 'sonner'
import { useUser } from '@/auth/useSession'
import { todayISO } from '@/lib/dates'
import { invalidateMoney, qk } from '@/lib/queryKeys'
import { deleteRule, getRule, listRules, runDueRecurring, saveRule, setRuleActive } from './api'

export function useRules() {
  const me = useUser().id
  return useQuery({ queryKey: [...qk.recurringRoot, 'list', me], queryFn: () => listRules(me) })
}

export function useRule(id: string) {
  return useQuery({ queryKey: qk.recurringRule(id), queryFn: () => getRule(id) })
}

function useInvalidateRules() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: qk.recurringRoot })
}

export function useSaveRule() {
  const invalidate = useInvalidateRules()
  return useMutation({ mutationFn: saveRule, onSuccess: invalidate })
}

export function useSetRuleActive() {
  const invalidate = useInvalidateRules()
  return useMutation({
    mutationFn: ({ id, active, nextRunOn }: { id: string; active: boolean; nextRunOn: string }) =>
      setRuleActive(id, active, nextRunOn),
    onSuccess: invalidate,
  })
}

export function useDeleteRule() {
  const invalidate = useInvalidateRules()
  return useMutation({ mutationFn: deleteRule, onSuccess: invalidate })
}

/** User ids this app session has already run recurring rules for. */
const ranFor = new Set<string>()

/**
 * Runs run_due_recurring() once per app open after login (Phase 6).
 * It is idempotent on the server, so a repeat (e.g. StrictMode) is harmless.
 */
export function useRunDueRecurringOnOpen() {
  const me = useUser().id
  const queryClient = useQueryClient()

  useEffect(() => {
    if (ranFor.has(me)) return
    ranFor.add(me)
    runDueRecurring(todayISO())
      .then((created) => {
        if (created > 0) {
          toast.success(created === 1 ? 'Added 1 recurring transaction' : `Added ${created} recurring transactions`)
          void invalidateMoney(queryClient)
          void queryClient.invalidateQueries({ queryKey: qk.recurringRoot })
        }
      })
      // Not worth interrupting the user; it runs again on the next app open.
      .catch((err) => console.warn('run_due_recurring failed', err))
  }, [me, queryClient])
}

/** Re-run after saving or resuming a rule, so a start date of today shows up at once. */
export function useRunDueRecurringNow() {
  const queryClient = useQueryClient()
  return async () => {
    const created = await runDueRecurring(todayISO())
    if (created > 0) {
      await Promise.all([invalidateMoney(queryClient), queryClient.invalidateQueries({ queryKey: qk.recurringRoot })])
    }
    return created
  }
}
