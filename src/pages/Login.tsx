import { useState, FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { Dumbbell } from '../components/Dumbbell'

const input =
  'w-full rounded-xl border border-neutral-800 bg-neutral-950/70 p-3 outline-none transition focus:border-lime-400 focus:ring-2 focus:ring-lime-400/40'

export default function Login() {
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) {
      setBusy(false)
      return setErr(error.message)
    }
    nav('/account')
  }

  return (
    <main className="relative flex min-h-[calc(100vh-64px)] items-center justify-center overflow-hidden px-5 py-10">
      {/* glowing background */}
      <div className="fc-glow pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-lime-400/25 blur-3xl" />
      <div className="fc-glow pointer-events-none absolute -bottom-24 right-0 h-72 w-72 rounded-full bg-orange-500/15 blur-3xl" />

      {/* drifting dumbbells */}
      <Dumbbell className="fc-float pointer-events-none absolute left-[-30px] top-24 w-32 opacity-10" />
      <Dumbbell className="fc-float pointer-events-none absolute bottom-20 right-[-20px] w-28 opacity-10" />
      <Dumbbell className="fc-float pointer-events-none absolute bottom-40 left-6 hidden w-16 opacity-10 sm:block" />

      <div className="fc-fade-up relative w-full max-w-sm rounded-3xl border border-neutral-800 bg-neutral-900/70 p-7 shadow-2xl shadow-black/50 backdrop-blur">
        <div className="flex flex-col items-center">
          <Dumbbell className="fc-lift w-28 drop-shadow-[0_0_16px_rgba(163,230,53,0.5)]" />
          <div className="fc-shadow mt-1 h-1.5 w-16 rounded-full bg-lime-400/30 blur-sm" />
        </div>

        <h1 className="fc-fade-up fc-d1 mt-5 text-center text-3xl font-black">Welcome back</h1>
        <p className="fc-fade-up fc-d2 mt-1 text-center text-sm text-neutral-400">Show up. Lift. Repeat.</p>

        <form onSubmit={submit} className="fc-fade-up fc-d3 mt-6 space-y-3">
          <input className={input} type="email" required autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <div className="relative">
            <input
              className={input + ' pr-16'}
              type={show ? 'text' : 'password'}
              required
              autoComplete="current-password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShow(!show)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-lime-400"
            >
              {show ? 'Hide' : 'Show'}
            </button>
          </div>

          {err && <p className="rounded-lg bg-red-900/50 p-3 text-sm">{err}</p>}

          <button
            disabled={busy}
            className="fc-btn flex w-full items-center justify-center gap-3 rounded-full bg-lime-400 py-3 font-bold text-black shadow-lg shadow-lime-400/20 transition hover:bg-lime-300 disabled:opacity-80"
          >
            {busy ? (
              <>
                <Dumbbell className="fc-lift w-10" />
                Logging in
              </>
            ) : (
              'Log in'
            )}
          </button>
        </form>

        <div className="fc-fade-up fc-d4 mt-5 space-y-2 text-center text-sm">
          <p>
            <Link to="/forgot" className="text-lime-400 transition hover:text-lime-300">Forgot password?</Link>
          </p>
          <p className="text-neutral-400">
            New here? <Link to="/register" className="font-semibold text-lime-400 transition hover:text-lime-300">Join now</Link>
          </p>
        </div>
      </div>
    </main>
  )
}
