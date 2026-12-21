import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'

type Plan = { id: string; name: string; price_inr: number; features: string[] }

export default function Renew() {
  const nav = useNavigate()
  const { session, loading } = useAuth()
  const [plans, setPlans] = useState<Plan[]>([])
  const [until, setUntil] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!session) return
    ;(async () => {
      const p = await supabase
        .from('plans')
        .select('id,name,price_inr,features')
        .eq('kind', 'membership')
        .eq('active', true)
        .order('sort_order')
      if (p.error) setErr(p.error.message)
      setPlans((p.data as Plan[]) || [])
      const today = new Date().toLocaleDateString('en-CA')
      const m = await supabase
        .from('memberships')
        .select('end_date')
        .eq('user_id', session.user.id)
        .eq('status', 'active')
        .gte('end_date', today)
        .order('end_date', { ascending: false })
        .limit(1)
      setUntil(m.data?.[0]?.end_date ?? null)
    })()
  }, [session])

  async function choose(id: string) {
    setErr(null)
    setBusy(id)
    const { error } = await supabase.rpc('request_membership', { p_plan: id })
    setBusy(null)
    if (error) return setErr(error.message)
    nav('/pay')
  }

  if (loading) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />

  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-3xl font-black">Renew or change plan</h1>
      {until ? (
        <p className="mt-2 text-sm text-neutral-300">
          Your current membership is valid until {until}. If you renew now, the new period starts the day after, so you lose no days.
        </p>
      ) : (
        <p className="mt-2 text-sm text-neutral-300">Choose a plan. It starts once the gym verifies your payment.</p>
      )}
      {err && <p className="mt-4 rounded bg-red-900/50 p-3 text-sm">{err}</p>}

      <div className="mt-5 space-y-3">
        {plans.map((p) => (
          <div key={p.id} className="rounded-2xl bg-neutral-900 p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-bold">{p.name}</h2>
              <span className="text-2xl font-extrabold text-lime-400">₹{p.price_inr.toLocaleString('en-IN')}</span>
            </div>
            <ul className="mt-2 space-y-1 text-sm text-neutral-300">
              {p.features.map((f) => <li key={f}>• {f}</li>)}
            </ul>
            <button
              disabled={busy !== null}
              onClick={() => choose(p.id)}
              className="mt-4 rounded-full bg-lime-400 px-5 py-2 font-bold text-black disabled:opacity-50"
            >
              {busy === p.id ? 'Please wait…' : 'Choose and pay'}
            </button>
          </div>
        ))}
      </div>
      <Link to="/account" className="mt-6 inline-block text-lime-400">Back to my account</Link>
    </main>
  )
}
