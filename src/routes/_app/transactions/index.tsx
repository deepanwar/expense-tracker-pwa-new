import { createFileRoute } from '@tanstack/react-router'
import { useCallback } from 'react'
import { parseFilters, type TxnFilters } from '@/features/transactions/filters'
import { TransactionsPage } from '@/features/transactions/TransactionsPage'

export const Route = createFileRoute('/_app/transactions/')({
  // Filters live in the URL, so they survive back/forward and can be linked to (e.g. from Reports).
  validateSearch: (search: Record<string, unknown>): TxnFilters => parseFilters(search),
  component: function TransactionsRoute() {
    const filters = Route.useSearch()
    const navigate = Route.useNavigate()
    const onFiltersChange = useCallback(
      (next: TxnFilters) => void navigate({ search: next, replace: true }),
      [navigate],
    )
    return <TransactionsPage filters={filters} onFiltersChange={onFiltersChange} />
  },
})
