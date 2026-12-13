import { createFileRoute } from '@tanstack/react-router'
import { AddTransactionPage, type AddMode } from '@/features/transactions/AddTransactionPage'

export const Route = createFileRoute('/_app/add')({
  // /add?type=income or /add?type=shared opens that form.
  validateSearch: (search: Record<string, unknown>): { type?: AddMode } => ({
    type: search.type === 'income' || search.type === 'shared' || search.type === 'expense' ? search.type : undefined,
  }),
  component: function AddRoute() {
    const { type } = Route.useSearch()
    return <AddTransactionPage mode={type} />
  },
})
