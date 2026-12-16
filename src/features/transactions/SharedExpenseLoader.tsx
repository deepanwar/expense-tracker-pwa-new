import { useUser } from '@/auth/useSession'
import { ErrorAlert } from '@/components/ErrorAlert'
import { Skeleton } from '@/components/ui/skeleton'
import { shareableGroups, useGroups } from '@/features/group/hooks'
import { NoGroupAlert } from '@/features/group/NoGroupAlert'
import type { Transaction } from './api'
import type { PersonalTxnValues } from './formValues'
import { SharedExpenseForm } from './SharedExpenseForm'
import { emptySharedValues, sharedValuesFromPersonal, sharedValuesFromTxn } from './sharedForm'

type Props = {
  /** Set when editing a shared bill. */
  txn?: Transaction
  /** Set when turning a saved personal expense into a shared one. */
  convert?: { id: string; values: PersonalTxnValues }
  /** Group to start with for a new bill. */
  groupId?: string
}

/** Waits for my groups, then opens the shared form (new, editing `txn`, or converting). */
export function SharedExpenseLoader({ txn, convert, groupId }: Props) {
  const me = useUser().id
  const query = useGroups()

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-11 w-full" />
        ))}
      </div>
    )
  }
  if (query.isError) {
    return <ErrorAlert title="Couldn’t load your groups" error={query.error} onRetry={() => query.refetch()} />
  }

  // A bill keeps its own group as a choice even if that is archived now.
  const usable = shareableGroups(query.data)
  const groups = query.data.filter((g) => usable.includes(g) || g.id === txn?.group_id)
  const start = groups.find((g) => g.id === (txn?.group_id ?? groupId)) ?? groups[0]
  if (!start) return <NoGroupAlert />

  const memberIds = start.members.map((m) => m.id)
  return (
    <SharedExpenseForm
      key={txn?.id ?? convert?.id ?? 'new'}
      id={txn?.id ?? convert?.id}
      converting={!!convert}
      groups={groups}
      initialGroupId={start.id}
      initial={
        txn
          ? sharedValuesFromTxn(txn, me, memberIds)
          : convert
            ? sharedValuesFromPersonal(convert.values, me, memberIds)
            : emptySharedValues(me, memberIds)
      }
    />
  )
}
