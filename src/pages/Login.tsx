import { useState, FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../supabase'

const input = 'w-full rounded-xl bg-neutral-900 p-3 outline-none focus:ring-2 focus:ring-lime-400'

export default function Login() {
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) return setErr(error.message)
    nav('/account')
  }

  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-3xl font-black">Member login</h1>
      <form onSubmit={submit} className="mt-6 space-y-3">
        <input className={input} placeholder="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className={input} placeholder="Password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        {err && <p className="rounded bg-red-900/50 p-3 text-sm">{err}</p>}
        <button disabled={busy} className="w-full rounded-full bg-lime-400 py-3 font-bold text-black disabled:opacity-50">
          {busy ? 'Logging in…' : 'Log in'}
        </button>
      </form>
      <p className="mt-3 text-sm">
        <Link to="/forgot" className="text-lime-400">Forgot password?</Link>
      </p>
      <p className="mt-4 text-sm text-neutral-400">
        New here? <Link to="/register" className="text-lime-400">Join now</Link>
      </p>
    </main>
  )
}
