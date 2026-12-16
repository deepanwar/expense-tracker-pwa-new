import { LockIcon } from 'lucide-react'
import { useUser } from '@/auth/useSession'
import { ErrorAlert } from '@/components/ErrorAlert'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import type { Group } from '@/features/group/api'
import { shareableGroups, useGroups, useMemberNames } from '@/features/group/hooks'
import { NoGroupAlert } from '@/features/group/NoGroupAlert'
import { todayISO } from '@/lib/dates'
import { formatINR, paiseToInput } from '@/lib/money'
import type { Transaction } from './api'
import { describeLoan } from './display'
import { LoanForm, type LoanGroup } from './LoanForm'

/** Waits for my groups, then opens the loan form (new, or editing `txn`). */
export function LoanLoader({ txn, groupId }: { txn?: Transaction; groupId?: string }) {
  const me = useUser().id
  const names = useMemberNames()
  const query = useGroups()

  if (query.isPending) return <Skeleton className="h-40 w-full" />
  if (query.isError) {
    return <ErrorAlert title="Couldn’t load your groups" error={query.error} onRetry={() => query.refetch()} />
  }
  const toChoice = (g: Group): LoanGroup => ({ id: g.id, name: g.name, others: g.members.filter((m) => m.id !== me) })

  if (txn) {
    const lender = txn.transaction_payers[0]
    const borrower = txn.transaction_splits[0]
    const lent = lender?.user_id === me
    if (!lent && borrower?.user_id !== me) {
      // The form is written from my side, so it can't edit a loan between two other people.
      return (
        <Alert>
          <LockIcon />
          <AlertTitle>{describeLoan(txn, me, (id) => names.get(id) ?? 'Someone', formatINR)}</AlertTitle>
          <AlertDescription>Only the two of them can change this loan.</AlertDescription>
        </Alert>
      )
    }
    const otherId = (lent ? borrower?.user_id : lender?.user_id) ?? ''
    const g = query.data.find((x) => x.id === txn.group_id)
    const choice: LoanGroup = g ? toChoice(g) : { id: txn.group_id, name: '', others: [] }
    if (!choice.others.some((o) => o.id === otherId)) choice.others.push({ id: otherId, name: 'Former member' })
    return (
      <LoanForm
        id={txn.id}
        groups={[choice]}
        initialGroupId={choice.id}
        initialOtherId={otherId}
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

  const groups = shareableGroups(query.data).map(toChoice)
  const start = groups.find((g) => g.id === groupId) ?? groups[0]
  if (!start) return <NoGroupAlert />
  return (
    <LoanForm
      groups={groups}
      initialGroupId={start.id}
      initialOtherId={start.others[0]!.id}
      initial={{ direction: 'lent', amountText: '', accountId: null, description: '', date: todayISO(), notes: '' }}
    />
  )
}
