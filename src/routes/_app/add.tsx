import { createFileRoute } from '@tanstack/react-router'
import { AddTransactionPage, type AddMode } from '@/features/transactions/AddTransactionPage'

type AddSearch = { type?: AddMode; group?: string }

const MODES: readonly AddMode[] = ['expense', 'shared', 'income', 'loan']

export const Route = createFileRoute('/_app/add')({
  // /add?type=income|shared|loan opens that form. ?group= picks the group and returns there after saving.
  validateSearch: (search: Record<string, unknown>): AddSearch => {
    const type = MODES.find((m) => m === search.type)
    return { ...(type ? { type } : {}), ...(typeof search.group === 'string' ? { group: search.group } : {}) }
  },
  component: function AddRoute() {
    const { type, group } = Route.useSearch()
    return <AddTransactionPage mode={type} groupId={group} />
  },
})
