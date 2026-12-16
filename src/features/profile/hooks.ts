import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useUser } from '@/auth/useSession'
import { qk } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'

/** The signed-in user's profiles row (created by the signup trigger). */
export function useMyProfile() {
  const user = useUser()
  return useQuery({
    queryKey: qk.profile(user.id),
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', user.id).single()
      if (error) throw error
      return data
    },
  })
}

export type UpiSettings = { upi_id: string | null; preferred_upi_app: string | null }

/** Saves my UPI ID and preferred app. The flatmate sees the UPI ID on settle-up. */
export function useSaveUpiSettings() {
  const user = useUser()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: UpiSettings) => {
      const { error } = await supabase.from('profiles').update(input).eq('id', user.id)
      if (error) throw error
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.profile(user.id) }),
        queryClient.invalidateQueries({ queryKey: qk.groupsRoot }),
      ]),
  })
}
