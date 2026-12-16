import { createFileRoute } from '@tanstack/react-router'
import { GroupsPage } from '@/features/group/GroupsPage'

export const Route = createFileRoute('/_app/groups/')({ component: GroupsPage })
