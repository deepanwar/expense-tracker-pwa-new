import { createFileRoute } from '@tanstack/react-router'
import { EditRulePage } from '@/features/recurring/EditRulePage'

export const Route = createFileRoute('/_app/settings/recurring/$id')({
  component: function EditRuleRoute() {
    const { id } = Route.useParams()
    return <EditRulePage id={id} />
  },
})
