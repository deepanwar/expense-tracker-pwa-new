import { PageHeader } from '@/components/PageHeader'
import { emptyValues } from './formValues'
import { TransactionForm } from './TransactionForm'

export function AddTransactionPage({ type }: { type?: 'expense' | 'income' }) {
  return (
    <section>
      <PageHeader title="Add" backTo="/transactions" />
      <TransactionForm key={type ?? 'expense'} initial={emptyValues(type)} />
    </section>
  )
}
