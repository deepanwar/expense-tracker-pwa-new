import { QueryClient } from '@tanstack/react-query'

/** One QueryClient for the app; also passed to the router context for route loaders. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
})
