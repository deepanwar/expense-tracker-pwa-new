import { createFileRoute } from '@tanstack/react-router'
import { EditTransactionPage } from '@/features/transactions/EditTransactionPage'

export const Route = createFileRoute('/_app/transactions/$id')({
  component: function EditTransactionRoute() {
    const { id } = Route.useParams()
    return <EditTransactionPage id={id} />
  },
})
