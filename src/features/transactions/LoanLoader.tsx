import { Link } from '@tanstack/react-router'
import { UsersIcon } from 'lucide-react'
import { useUser } from '@/auth/useSession'
import { ErrorAlert } from '@/components/ErrorAlert'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useMyGroup } from '@/features/group/hooks'
import { todayISO } from '@/lib/dates'
import { paiseToInput } from '@/lib/money'
import type { Transaction } from './api'
import { LoanForm } from './LoanForm'

/** Waits for the flat group, then opens the loan form (new, or editing `txn`). */
export function LoanLoader({ txn }: { txn?: Transaction }) {
  const me = useUser().id
  const group = useMyGroup()

  if (group.isPending) return <Skeleton className="h-40 w-full" />
  if (group.isError) {
    return <ErrorAlert title="Couldn’t load your flat" error={group.error} onRetry={() => group.refetch()} />
  }

  const members = group.data?.members ?? []
  if (txn) {
    const lender = txn.transaction_payers[0]
    const borrower = txn.transaction_splits[0]
    const lent = lender?.user_id === me
    const otherId = (lent ? borrower?.user_id : lender?.user_id) ?? ''
    const other = members.find((m) => m.id === otherId) ?? { id: otherId, name: 'Former member' }
    return (
      <LoanForm
        id={txn.id}
        groupId={txn.group_id}
        other={other}
        initial={{
          direction: lent ? 'lent' : 'borrowed',
          amountText: paiseToInput(txn.total_amount),
          accountId: lent ? (lender?.account_id ?? null) : null,
          description: txn.description,
          date: txn.txn_date,
          notes: txn.notes ?? '',
        }}
      />
    )
  }

  const mate = members.find((m) => m.id !== me)
  if (!group.data || !mate) {
    return (
      <Alert>
        <UsersIcon />
        <AlertTitle>{group.data ? 'Add your flatmate first' : 'Set up your flat first'}</AlertTitle>
        <AlertDescription>Loans are tracked with your flatmate.</AlertDescription>
        <AlertAction>
          <Button asChild size="sm" variant="outline">
            <Link to="/settings/group">Set up</Link>
          </Button>
        </AlertAction>
      </Alert>
    )
  }

  return (
    <LoanForm
      groupId={group.data.id}
      other={mate}
      initial={{ direction: 'lent', amountText: '', accountId: null, description: '', date: todayISO(), notes: '' }}
    />
  )
}
