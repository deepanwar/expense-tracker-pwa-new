import { useNavigate } from '@tanstack/react-router'
import { PageHeader } from '@/components/PageHeader'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { emptyValues } from './formValues'
import { LoanLoader } from './LoanLoader'
import { SharedExpenseLoader } from './SharedExpenseLoader'
import { TransactionForm } from './TransactionForm'

export type AddMode = 'expense' | 'shared' | 'income' | 'loan'

export function AddTransactionPage({ mode = 'expense' }: { mode?: AddMode }) {
  const navigate = useNavigate()

  return (
    <section className="flex flex-col gap-6">
      <PageHeader title="Add" backTo="/transactions" />
      {/* The mode lives in the URL (?type=), so each form starts fresh when it changes. */}
      <ToggleGroup
        type="single"
        variant="outline"
        value={mode}
        onValueChange={(next) => {
          if (next === 'expense' || next === 'shared' || next === 'income' || next === 'loan') {
            void navigate({ to: '/add', search: { type: next }, replace: true })
          }
        }}
        aria-label="Type"
        className="grid w-full grid-cols-4"
        spacing={0}
      >
        <ToggleGroupItem value="expense">Expense</ToggleGroupItem>
        <ToggleGroupItem value="shared">Shared</ToggleGroupItem>
        <ToggleGroupItem value="income">Income</ToggleGroupItem>
        <ToggleGroupItem value="loan">Loan</ToggleGroupItem>
      </ToggleGroup>

      {mode === 'shared' ? (
        <SharedExpenseLoader />
      ) : mode === 'loan' ? (
        <LoanLoader />
      ) : (
        <TransactionForm key={mode} initial={emptyValues(mode)} />
      )}
    </section>
  )
}
