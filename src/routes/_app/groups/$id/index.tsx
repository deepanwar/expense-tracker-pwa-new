import { createFileRoute } from '@tanstack/react-router'
import { GroupPage } from '@/features/group/GroupPage'

export const Route = createFileRoute('/_app/groups/$id/')({
  component: function GroupRoute() {
    const { id } = Route.useParams()
    return <GroupPage id={id} />
  },
})
