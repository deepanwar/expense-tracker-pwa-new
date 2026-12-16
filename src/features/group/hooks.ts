import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useUser } from '@/auth/useSession'
import { qk } from '@/lib/queryKeys'
import { addGroupMember, createGroup, listGroups, renameGroup, setGroupArchived, type Group } from './api'
import { firstName } from './names'

/** All my groups with members, archived included. */
export function useGroups() {
  return useQuery({ queryKey: qk.groupsRoot, queryFn: listGroups, staleTime: 5 * 60_000 })
}

/** Groups a new bill can go into: active, with someone to share with. */
export function shareableGroups(groups: readonly Group[]): Group[] {
  return groups.filter((g) => !g.archived && g.members.length > 1)
}

/** userId -> display name ("You" for me, first name for others), across all my groups. */
export function useMemberNames() {
  const me = useUser().id
  const { data } = useGroups()
  return useMemo(
    () =>
      new Map((data ?? []).flatMap((g) => g.members.map((m) => [m.id, m.id === me ? 'You' : firstName(m.name)] as const))),
    [data, me],
  )
}

/** Runs a group change, then refreshes my groups. */
function useGroupMutation<V, R>(mutationFn: (vars: V) => Promise<R>, alsoRefresh: readonly (readonly string[])[] = []) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all([qk.groupsRoot, ...alsoRefresh].map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  })
}

export function useCreateGroup() {
  return useGroupMutation((name: string) => createGroup(name))
}

export function useRenameGroup() {
  return useGroupMutation(({ id, name }: { id: string; name: string }) => renameGroup(id, name))
}

export function useArchiveGroup() {
  // Archiving pauses the group's recurring rules.
  return useGroupMutation(
    ({ id, archived }: { id: string; archived: boolean }) => setGroupArchived(id, archived),
    [qk.recurringRoot],
  )
}

export function useAddMember() {
  // A new member makes their categories visible too.
  return useGroupMutation(
    ({ groupId, email }: { groupId: string; email: string }) => addGroupMember(groupId, email),
    [qk.categoriesRoot],
  )
}
