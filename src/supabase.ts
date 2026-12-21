import { createClient } from '@supabase/supabase-js'

// Remember password-recovery links before the auth client rewrites the address bar
if (typeof window !== 'undefined' && window.location.hash.includes('type=recovery')) {
  try {
    sessionStorage.setItem('fc-recovery', '1')
  } catch {
    /* ignore */
  }
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isConfigured = Boolean(url && key)
export const supabaseUrl = url || 'http://localhost'
export const supabaseKey = key || 'missing'

// Only the public key is ever used in the browser.
export const supabase = createClient(supabaseUrl, supabaseKey)
