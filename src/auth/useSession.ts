import type { Session, User } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'
import { supabase } from '../lib/supabase'

export type AuthState = {
  session: Session | null
  user: User | null
  /** True until the stored session has been read on startup. */
  loading: boolean
}

export const AuthContext = createContext<AuthState | null>(null)

export function useSession(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useSession must be used inside <AuthProvider>')
  return ctx
}

/** The signed-in user. Only use below <RequireAuth>, where a user always exists. */
export function useUser(): User {
  const { user } = useSession()
  if (!user) throw new Error('useUser called without a signed-in user')
  return user
}

export function signInWithGoogle() {
  return supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: new URL(import.meta.env.BASE_URL, window.location.origin).href },
  })
}

export function signOut() {
  return supabase.auth.signOut()
}
