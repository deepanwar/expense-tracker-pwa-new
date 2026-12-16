import { createFileRoute, redirect } from '@tanstack/react-router'
import { SettlePage } from '@/features/settle/SettlePage'

type SettleSearch = { group?: string; person?: string }

export const Route = createFileRoute('/_app/settle')({
  // /settle?group=…&person=…: settling is always with one person in one group.
  validateSearch: (search: Record<string, unknown>): SettleSearch => ({
    ...(typeof search.group === 'string' ? { group: search.group } : {}),
    ...(typeof search.person === 'string' ? { person: search.person } : {}),
  }),
  beforeLoad: ({ search }) => {
    if (!search.group || !search.person) throw redirect({ to: '/groups' })
  },
  component: function SettleRoute() {
    const { group, person } = Route.useSearch()
    return <SettlePage key={`${group}|${person}`} groupId={group!} personId={person!} />
  },
})
