import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useUser } from '@/auth/useSession'
import { qk } from '@/lib/queryKeys'
import { addGroupMember, createGroup, getMyGroup } from './api'
import { firstName } from './names'

/** The flat group with its members, or null if I haven't created or joined one. */
export function useMyGroup() {
  return useQuery({ queryKey: qk.groupRoot, queryFn: getMyGroup, staleTime: 5 * 60_000 })
}

/** userId -> display name ("You" for me, first name for others). */
export function useMemberNames() {
  const me = useUser().id
  const { data } = useMyGroup()
  return useMemo(
    () => new Map((data?.members ?? []).map((m) => [m.id, m.id === me ? 'You' : firstName(m.name)])),
    [data, me],
  )
}

export function useCreateGroup() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (name: string) => createGroup(name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.groupRoot }),
  })
}

export function useAddMember() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ groupId, email }: { groupId: string; email: string }) => addGroupMember(groupId, email),
    // A new member makes their categories and shared bills visible too.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.groupRoot }),
        queryClient.invalidateQueries({ queryKey: qk.categoriesRoot }),
      ]),
  })
}
