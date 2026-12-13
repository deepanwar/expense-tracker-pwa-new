import { createFileRoute } from '@tanstack/react-router'
import { AddTransactionPage } from '@/features/transactions/AddTransactionPage'

export const Route = createFileRoute('/_app/add')({
  // /add?type=income opens the form on Income.
  validateSearch: (search: Record<string, unknown>): { type?: 'expense' | 'income' } => ({
    type: search.type === 'income' || search.type === 'expense' ? search.type : undefined,
  }),
  component: function AddRoute() {
    const { type } = Route.useSearch()
    return <AddTransactionPage type={type} />
  },
})
