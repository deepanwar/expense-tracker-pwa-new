import { createRouter } from '@tanstack/react-router'
import { queryClient } from '@/lib/queryClient'
import { routeTree } from './routeTree.gen'

export const router = createRouter({
  routeTree,
  basepath: import.meta.env.BASE_URL,
  context: {
    queryClient,
    // Replaced on every render by <RouterProvider context={{ auth }}> in main.tsx.
    auth: undefined!,
  },
  defaultPreload: 'intent',
  // Loaders read from TanStack Query's cache, so the router doesn't cache on its own.
  defaultPreloadStaleTime: 0,
  scrollRestoration: true,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
