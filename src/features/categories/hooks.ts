import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useUser } from '@/auth/useSession'
import { qk } from '@/lib/queryKeys'
import { createCategory, listCategories, updateCategory, type CategoryInput, type CategoryKind } from './api'
import { pickable } from './utils'

/** Every visible category (system, mine, flatmate's), archived included. Use for lookups by id. */
export function useCategories() {
  return useQuery({ queryKey: qk.categoriesRoot, queryFn: listCategories, staleTime: 5 * 60_000 })
}

/** Lookup map for showing a category by id (e.g. on a transaction row). */
export function useCategoryMap() {
  const { data } = useCategories()
  return useMemo(() => new Map((data ?? []).map((c) => [c.id, c])), [data])
}

/**
 * Categories to offer in a picker for one kind: system defaults plus my own,
 * not archived. My own come first.
 */
export function useCategoryOptions(kind: CategoryKind) {
  const user = useUser()
  const query = useCategories()
  const options = useMemo(() => pickable(query.data ?? [], kind, user.id), [query.data, kind, user.id])
  return { ...query, options }
}

/** Create (no id) or update (with id) one of my categories. */
export function useSaveCategory() {
  const user = useUser()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: CategoryInput }) => {
      if (!id) return createCategory(user.id, input)
      const { kind: _kind, ...rest } = input
      return updateCategory(id, rest)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.categoriesRoot }),
  })
}
