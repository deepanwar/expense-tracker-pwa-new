import { createFileRoute } from '@tanstack/react-router'
import { GroupSettingsPage } from '@/features/group/GroupSettingsPage'

export const Route = createFileRoute('/_app/groups/$id/settings')({
  component: function GroupSettingsRoute() {
    const { id } = Route.useParams()
    return <GroupSettingsPage id={id} />
  },
})
