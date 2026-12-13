import { createFileRoute } from '@tanstack/react-router'
import { useCallback } from 'react'
import { monthOf, type Scope } from '@/features/reports/report'
import { ReportsPage } from '@/features/reports/ReportsPage'
import { todayISO } from '@/lib/dates'

type ReportsSearch = { month?: string; scope?: Scope }

export const Route = createFileRoute('/_app/reports')({
  // ?month=2026-11&scope=shared, so a report can be linked to and survives back/forward.
  validateSearch: (search: Record<string, unknown>): ReportsSearch => ({
    ...(typeof search.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(search.month)
      ? { month: search.month }
      : {}),
    ...(search.scope === 'personal' || search.scope === 'shared' ? { scope: search.scope } : {}),
  }),
  component: function ReportsRoute() {
    const search = Route.useSearch()
    const navigate = Route.useNavigate()
    const thisMonth = monthOf(todayISO())
    const month = search.month && `${search.month}-01` <= thisMonth ? `${search.month}-01` : thisMonth
    const onChange = useCallback(
      (next: { month?: string; scope?: Scope }) =>
        void navigate({
          replace: true,
          search: (prev) => {
            const m = (next.month ?? (prev.month ? `${prev.month}-01` : thisMonth)).slice(0, 7)
            const scope = next.scope ?? prev.scope ?? 'all'
            return {
              ...(m !== thisMonth.slice(0, 7) ? { month: m } : {}),
              ...(scope !== 'all' ? { scope } : {}),
            }
          },
        }),
      [navigate, thisMonth],
    )
    return <ReportsPage month={month} scope={search.scope ?? 'all'} thisMonth={thisMonth} onChange={onChange} />
  },
})
