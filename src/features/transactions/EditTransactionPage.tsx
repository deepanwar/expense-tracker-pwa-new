import { Link } from '@tanstack/react-router'
import { SearchXIcon, UsersIcon } from 'lucide-react'
import { useState } from 'react'
import { useUser } from '@/auth/useSession'
import { ErrorAlert } from '@/components/ErrorAlert'
import { PageHeader } from '@/components/PageHeader'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { isPersonal, myAccountId } from './display'
import type { PersonalTxnValues } from './formValues'
import { useTransaction } from './hooks'
import { LoanLoader } from './LoanLoader'
import { SharedExpenseLoader } from './SharedExpenseLoader'
import { TransactionForm } from './TransactionForm'

export function EditTransactionPage({ id, fromGroup }: { id: string; fromGroup?: string }) {
  const me = useUser().id
  const txn = useTransaction(id)
  // Making a personal expense shared: the form as typed moves to the shared form. Nothing is saved until Save.
  const [draft, setDraft] = useState<PersonalTxnValues | null>(null)
  const [converting, setConverting] = useState(false)

  return (
    <section>
      <PageHeader
        title="Edit transaction"
        backTo={fromGroup ? '/groups/$id' : '/transactions'}
        backParams={fromGroup ? { id: fromGroup } : undefined}
      />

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

      {txn.data?.type === 'loan' && <LoanLoader txn={txn.data} />}

      {txn.data && isPersonal(txn.data) && txn.data.created_by === me && !converting && (
        <TransactionForm
          id={txn.data.id}
          initial={
            draft ?? {
              type: txn.data.type,
              amount: txn.data.total_amount,
              description: txn.data.description,
              categoryId: txn.data.category_id,
              accountId: myAccountId(txn.data, me),
              date: txn.data.txn_date,
              notes: txn.data.notes ?? '',
            }
          }
          onMakeShared={
            txn.data.type === 'expense'
              ? (values) => {
                  setDraft(values)
                  setConverting(true)
                  window.scrollTo(0, 0)
                }
              : undefined
          }
        />
      )}

      {txn.data && isPersonal(txn.data) && txn.data.created_by === me && converting && draft && (
        <div className="flex flex-col gap-6">
          <Alert>
            <UsersIcon />
            <AlertTitle>Everyone in the group will see this expense</AlertTitle>
            <AlertDescription>
              They can see and edit the description, amount, date, category and notes, but not your account. Nothing
              changes until you save.
            </AlertDescription>
          </Alert>
          <SharedExpenseLoader convert={{ id: txn.data.id, values: draft }} />
          <Button type="button" variant="ghost" size="lg" onClick={() => setConverting(false)}>
            Keep it personal
          </Button>
        </div>
      )}
    </section>
  )
}
