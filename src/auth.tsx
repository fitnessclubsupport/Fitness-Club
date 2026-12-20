import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'

export type Profile = {
  id: string
  role: 'member' | 'staff' | 'admin'
  status: 'pending' | 'active' | 'suspended' | 'rejected'
  full_name: string | null
}

type Ctx = {
  session: Session | null
  profile: Profile | null
  loading: boolean
  refresh: () => Promise<void>
}

const AuthCtx = createContext<Ctx>({
  session: null,
  profile: null,
  loading: true,
  refresh: async () => {}
})

export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  async function loadProfile(s: Session | null) {
    if (!s) {
      setProfile(null)
      return
    }
    const { data } = await supabase
      .from('profiles')
      .select('id,role,status,full_name')
      .eq('id', s.user.id)
      .single()
    setProfile((data as Profile) ?? null)
  }

  async function refresh() {
    const { data } = await supabase.auth.getSession()
    setSession(data.session)
    await loadProfile(data.session)
  }

  useEffect(() => {
    refresh().finally(() => setLoading(false))
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
      // defer to avoid calling Supabase inside its own auth callback
      setTimeout(() => loadProfile(s), 0)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  return (
    <AuthCtx.Provider value={{ session, profile, loading, refresh }}>
      {children}
    </AuthCtx.Provider>
  )
}
