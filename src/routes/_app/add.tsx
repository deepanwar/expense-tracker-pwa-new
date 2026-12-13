import { createFileRoute } from '@tanstack/react-router'
import { AddTransactionPage, type AddMode } from '@/features/transactions/AddTransactionPage'

export const Route = createFileRoute('/_app/add')({
  // /add?type=income|shared|loan opens that form.
  validateSearch: (search: Record<string, unknown>): { type?: AddMode } => ({
    type: search.type === 'income' || search.type === 'shared' || search.type === 'loan' || search.type === 'expense' ? search.type : undefined,
  }),
  component: function AddRoute() {
    const { type } = Route.useSearch()
    return <AddTransactionPage mode={type} />
  },
})
