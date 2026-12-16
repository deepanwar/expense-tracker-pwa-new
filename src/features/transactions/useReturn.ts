import { useNavigate, useSearch } from '@tanstack/react-router'

/** Where to go after saving or deleting: the group in ?group= (opened from its page), else Activity. */
export function useReturn() {
  const navigate = useNavigate()
  const group = useSearch({ strict: false, select: (s) => s.group })
  return () =>
    void (group ? navigate({ to: '/groups/$id', params: { id: group } }) : navigate({ to: '/transactions' }))
}
