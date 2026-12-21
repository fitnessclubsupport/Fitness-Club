import { useState, FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabase'

const input = 'w-full rounded-xl bg-neutral-900 p-3 outline-none focus:ring-2 focus:ring-lime-400'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    setBusy(true)
    const redirectTo = `${location.origin}${import.meta.env.BASE_URL}`
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo })
    setBusy(false)
    if (error) return setErr(error.message)
    setSent(true)
  }

  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-3xl font-black">Forgot password</h1>
      {sent ? (
        <div className="mt-6 rounded-2xl bg-neutral-900 p-5">
          <p>If an account exists for that email, a reset link has been sent. Check your spam folder too.</p>
          <p className="mt-2 text-sm text-neutral-400">If nothing arrives within a few minutes, please ask the gym to help you.</p>
          <Link to="/login" className="mt-4 inline-block text-lime-400">Back to login</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-3">
          <p className="text-sm text-neutral-400">Enter the email you registered with and we will send you a link to set a new password.</p>
          <input className={input} type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          {err && <p className="rounded bg-red-900/50 p-3 text-sm">{err}</p>}
          <button disabled={busy} className="w-full rounded-full bg-lime-400 py-3 font-bold text-black disabled:opacity-50">
            {busy ? 'Sending…' : 'Send reset link'}
          </button>
          <Link to="/login" className="inline-block text-sm text-lime-400">Back to login</Link>
        </form>
      )}
    </main>
  )
}
