import { RouterProvider } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useSession } from '@/auth/useSession'
import { FullScreenSpinner } from '@/components/FullScreenSpinner'
import { router } from './router'

/** Renders the router once the stored session is known, and re-runs route guards on sign-in/out. */
export function App() {
  const auth = useSession()
  const userId = auth.session?.user.id

  useEffect(() => {
    if (!auth.loading) void router.invalidate()
  }, [auth.loading, userId])

  if (auth.loading) return <FullScreenSpinner />
  return <RouterProvider router={router} context={{ auth }} />
}
