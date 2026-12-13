import { createFileRoute, redirect } from '@tanstack/react-router'
import { AppShell } from '@/components/AppShell'
import { useRunDueRecurringOnOpen } from '@/features/recurring/hooks'

/** Pathless layout for every signed-in screen: auth guard + bottom tab bar. */
export const Route = createFileRoute('/_app')({
  beforeLoad: ({ context, location }) => {
    if (!context.auth.session) {
      throw redirect({ to: '/login', search: { redirect: location.href } })
    }
  },
  component: function AppLayout() {
    // Adds any due recurring transactions once per app open.
    useRunDueRecurringOnOpen()
    return <AppShell />
  },
})
