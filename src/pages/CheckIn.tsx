import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'

type S = { kind: 'idle' | 'working' | 'ok' | 'already' | 'error'; msg?: string; at?: string }

export default function CheckIn() {
  const [sp] = useSearchParams()
  const token = sp.get('t')
  const { session, loading } = useAuth()
  const [s, setS] = useState<S>({ kind: 'idle' })
  const ran = useRef(false)

  useEffect(() => {
    if (loading || !session || !token || ran.current) return
    ran.current = true
    setS({ kind: 'working' })
    supabase.rpc('check_in', { p_token: token }).then(({ data, error }) => {
      if (error) return setS({ kind: 'error', msg: error.message })
      setS({ kind: data.result === 'checked_in' ? 'ok' : 'already', at: data.at })
    })
  }, [loading, session, token])

  const time = s.at
    ? new Date(s.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
    : ''

  if (loading) return <p className="p-6">Loading…</p>

  return (
    <main className="mx-auto max-w-xl p-6 text-center">
      {!token && (
        <p className="rounded-2xl bg-neutral-900 p-6">
          Scan the QR code at the gym entrance with your phone camera to check in.
        </p>
      )}

      {token && !session && (
        <div className="rounded-2xl bg-neutral-900 p-6">
          <p className="font-bold">Log in to check in</p>
          <p className="mt-1 text-sm text-neutral-400">After logging in, scan the QR code again.</p>
          <div className="mt-4 flex justify-center gap-3">
            <Link to="/login" className="rounded-full bg-lime-400 px-5 py-2 font-bold text-black">Log in</Link>
            <Link to="/register" className="rounded-full border border-neutral-600 px-5 py-2 font-bold">Join now</Link>
          </div>
        </div>
      )}

      {token && session && s.kind === 'working' && <p>Checking you in…</p>}

      {s.kind === 'ok' && (
        <div className="rounded-2xl bg-neutral-900 p-8">
          <p className="text-5xl">✅</p>
          <p className="mt-3 text-2xl font-black text-lime-400">You're checked in</p>
          <p className="mt-1 text-neutral-300">{time}</p>
        </div>
      )}

      {s.kind === 'already' && (
        <div className="rounded-2xl bg-neutral-900 p-8">
          <p className="text-5xl">👍</p>
          <p className="mt-3 text-xl font-bold">Already checked in today</p>
          <p className="mt-1 text-neutral-300">{time}</p>
        </div>
      )}

      {s.kind === 'error' && <p className="rounded-2xl bg-red-900/50 p-6">{s.msg}</p>}

      {session && (
        <Link to="/account" className="mt-6 inline-block text-lime-400">My account</Link>
      )}
    </main>
  )
}
