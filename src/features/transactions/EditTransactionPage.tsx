import { Link } from '@tanstack/react-router'
import { HandCoinsIcon, SearchXIcon } from 'lucide-react'
import { useUser } from '@/auth/useSession'
import { ErrorAlert } from '@/components/ErrorAlert'
import { PageHeader } from '@/components/PageHeader'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { isPersonal, myAccountId } from './display'
import { useTransaction } from './hooks'
import { SharedExpenseLoader } from './SharedExpenseLoader'
import { TransactionForm } from './TransactionForm'

export function EditTransactionPage({ id }: { id: string }) {
  const me = useUser().id
  const txn = useTransaction(id)

  return (
    <section>
      <PageHeader title="Edit transaction" backTo="/transactions" />

      {txn.isPending && (
        <div className="flex flex-col gap-4">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-11 w-full" />
          ))}
        </div>
      )}
      {txn.isError && <ErrorAlert title="Couldn’t load this transaction" error={txn.error} onRetry={() => txn.refetch()} />}

      {txn.isSuccess && !txn.data && (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle>Transaction not found</EmptyTitle>
            <EmptyDescription>It may have been deleted.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <Link to="/transactions">Back to activity</Link>
            </Button>
          </EmptyContent>
        </Empty>
      )}

      {txn.data?.type === 'group_expense' && <SharedExpenseLoader txn={txn.data} />}

      {txn.data?.type === 'loan' && (
        <Alert>
          <HandCoinsIcon />
          <AlertTitle>Loan</AlertTitle>
          <AlertDescription>Editing loans comes with balances and settle-up (Phase 5).</AlertDescription>
        </Alert>
      )}

      {txn.data && isPersonal(txn.data) && txn.data.created_by === me && (
        <TransactionForm
          id={txn.data.id}
          initial={{
            type: txn.data.type,
            amount: txn.data.total_amount,
            description: txn.data.description,
            categoryId: txn.data.category_id,
            accountId: myAccountId(txn.data, me),
            date: txn.data.txn_date,
            notes: txn.data.notes ?? '',
          }}
        />
      )}
    </section>
  )
}
