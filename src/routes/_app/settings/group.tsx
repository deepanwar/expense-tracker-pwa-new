import { createFileRoute } from '@tanstack/react-router'
import { GroupPage } from '@/features/group/GroupPage'

export const Route = createFileRoute('/_app/settings/group')({ component: GroupPage })
