import { useEffect, useState } from 'react'
import { HashRouter, Routes, Route } from 'react-router-dom'
import { supabase, isConfigured } from './supabase'

type Plan = { id: string; name: string; price_inr: number; kind: string }
type Gym = { name: string }

function Home() {
  const [gym, setGym] = useState<Gym | null>(null)
  const [plans, setPlans] = useState<Plan[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isConfigured) {
      setError('Supabase is not configured. Add SUPABASE_URL and SUPABASE_ANON_KEY as repository variables.')
      return
    }
    ;(async () => {
      const g = await supabase.from('gyms').select('name').limit(1).single()
      const p = await supabase.from('plans').select('id,name,price_inr,kind').order('sort_order')
      if (g.error || p.error) {
        setError((g.error || p.error)!.message)
        return
      }
      setGym(g.data)
      setPlans(p.data || [])
    })()
  }, [])

  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-3xl font-extrabold">{gym?.name ?? 'Fitness Club Wilson Garden'}</h1>
      <p className="mt-1 text-sm text-neutral-400">Phase 2: live connection check</p>

      {error && <p className="mt-6 rounded bg-red-900/50 p-3 text-sm">{error}</p>}

      {!error && (
        <ul className="mt-6 space-y-2">
          {plans.map((pl) => (
            <li key={pl.id} className="flex justify-between rounded-xl bg-neutral-900 p-4">
              <span className="font-semibold">{pl.name}</span>
              <span className="text-lime-400">₹{pl.price_inr.toLocaleString('en-IN')}</span>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="*" element={<Home />} />
      </Routes>
    </HashRouter>
  )
}
