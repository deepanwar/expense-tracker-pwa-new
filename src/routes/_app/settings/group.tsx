import { createFileRoute, redirect } from '@tanstack/react-router'

// The single-flat screen used to live here; groups have their own pages now.
export const Route = createFileRoute('/_app/settings/group')({
  beforeLoad: () => {
    throw redirect({ to: '/groups' })
  },
})
