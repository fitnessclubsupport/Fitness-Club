import { useState, FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'

const input = 'w-full rounded-xl bg-neutral-900 p-3 outline-none focus:ring-2 focus:ring-lime-400'

export default function ResetPassword() {
  const { session, loading } = useAuth()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    if (pw.length < 8) return setErr('Password must be at least 8 characters.')
    if (pw !== pw2) return setErr('The two passwords do not match.')
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pw })
    setBusy(false)
    if (error) return setErr(error.message)
    setDone(true)
  }

  if (loading) return <p className="p-6">Loading…</p>

  if (!session)
    return (
      <main className="mx-auto max-w-xl p-6">
        <p className="rounded-2xl bg-neutral-900 p-5">This link has expired or was already used. Please request a new one.</p>
        <Link to="/forgot" className="mt-4 inline-block text-lime-400">Forgot password</Link>
      </main>
    )

  if (done)
    return (
      <main className="mx-auto max-w-xl p-6">
        <p className="rounded-2xl bg-neutral-900 p-5">Your password has been changed.</p>
        <Link to="/account" className="mt-4 inline-block rounded-full bg-lime-400 px-6 py-3 font-bold text-black">Go to my account</Link>
      </main>
    )

  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-3xl font-black">Set a new password</h1>
      <form onSubmit={submit} className="mt-6 space-y-3">
        <input className={input} type="password" required placeholder="New password (min 8 characters)" value={pw} onChange={(e) => setPw(e.target.value)} />
        <input className={input} type="password" required placeholder="Repeat new password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        {err && <p className="rounded bg-red-900/50 p-3 text-sm">{err}</p>}
        <button disabled={busy} className="w-full rounded-full bg-lime-400 py-3 font-bold text-black disabled:opacity-50">
          {busy ? 'Saving…' : 'Save password'}
        </button>
      </form>
    </main>
  )
}
