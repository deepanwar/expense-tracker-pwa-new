import { createFileRoute, redirect } from '@tanstack/react-router'
import { LoginPage } from '@/auth/LoginPage'

export const Route = createFileRoute('/login')({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => ({
    redirect: typeof search.redirect === 'string' && search.redirect.startsWith('/') ? search.redirect : undefined,
  }),
  beforeLoad: ({ context, search }) => {
    if (context.auth.session) throw redirect({ href: search.redirect ?? '/' })
  },
  component: LoginPage,
})
