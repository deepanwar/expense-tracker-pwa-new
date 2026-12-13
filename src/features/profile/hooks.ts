import { useQuery } from '@tanstack/react-query'
import { useUser } from '../../auth/useSession'
import { qk } from '../../lib/queryKeys'
import { supabase } from '../../lib/supabase'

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
