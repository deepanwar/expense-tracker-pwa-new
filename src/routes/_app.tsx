import { createFileRoute, redirect } from '@tanstack/react-router'
import { AppShell } from '@/components/AppShell'

/** Pathless layout for every signed-in screen: auth guard + bottom tab bar. */
export const Route = createFileRoute('/_app')({
  beforeLoad: ({ context, location }) => {
    if (!context.auth.session) {
      throw redirect({ to: '/login', search: { redirect: location.href } })
    }
  },
  component: AppShell,
})
