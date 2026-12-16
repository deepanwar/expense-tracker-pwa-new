import { createFileRoute } from '@tanstack/react-router'
import { EditTransactionPage } from '@/features/transactions/EditTransactionPage'

export const Route = createFileRoute('/_app/transactions/$id')({
  // ?group= is set when opened from a group page: back and save return there.
  validateSearch: (search: Record<string, unknown>): { group?: string } =>
    typeof search.group === 'string' ? { group: search.group } : {},
  component: function EditTransactionRoute() {
    const { id } = Route.useParams()
    const { group } = Route.useSearch()
    return <EditTransactionPage id={id} fromGroup={group} />
  },
})
