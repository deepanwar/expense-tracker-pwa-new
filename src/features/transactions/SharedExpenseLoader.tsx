import { Link } from '@tanstack/react-router'
import { UsersIcon } from 'lucide-react'
import { useUser } from '@/auth/useSession'
import { ErrorAlert } from '@/components/ErrorAlert'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useMyGroup } from '@/features/group/hooks'
import type { Transaction } from './api'
import type { PersonalTxnValues } from './formValues'
import { SharedExpenseForm } from './SharedExpenseForm'
import { emptySharedValues, sharedValuesFromPersonal, sharedValuesFromTxn } from './sharedForm'

type Props = {
  /** Set when editing a shared bill. */
  txn?: Transaction
  /** Set when turning a saved personal expense into a shared one. */
  convert?: { id: string; values: PersonalTxnValues }
}

/** Waits for the flat group, then opens the shared form (new, editing `txn`, or converting). */
export function SharedExpenseLoader({ txn, convert }: Props) {
  const me = useUser().id
  const group = useMyGroup()

  if (group.isPending) {
    return (
      <div className="flex flex-col gap-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-11 w-full" />
        ))}
      </div>
    )
  }
  if (group.isError) {
    return <ErrorAlert title="Couldn’t load your flat" error={group.error} onRetry={() => group.refetch()} />
  }

  const g = group.data
  // Editing needs only the bill's own group; adding needs a flat with someone to share with.
  if (!txn && (!g || g.members.length < 2)) {
    return (
      <Alert>
        <UsersIcon />
        <AlertTitle>{g ? 'Add your flatmate first' : 'Set up your flat first'}</AlertTitle>
        <AlertDescription>Shared expenses are split between the people in your flat.</AlertDescription>
        <AlertAction>
          <Button asChild size="sm" variant="outline">
            <Link to="/settings/group">Set up</Link>
          </Button>
        </AlertAction>
      </Alert>
    )
  }

  const members = g && (!txn || txn.group_id === g.id) ? g.members : []
  const memberIds = members.map((m) => m.id)
  const groupId = txn?.group_id ?? g!.id

  return (
    <SharedExpenseForm
      key={txn?.id ?? convert?.id ?? 'new'}
      id={txn?.id ?? convert?.id}
      converting={!!convert}
      groupId={groupId}
      members={members}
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
