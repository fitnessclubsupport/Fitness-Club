import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, isConfigured } from '../supabase'
import { Dumbbell } from '../components/Dumbbell'

type Plan = {
  id: string
  kind: string
  name: string
  price_inr: number
  features: string[]
  offer_text: string | null
}
type Settings = { address: string | null; phone: string | null; email: string | null; hours_text: string | null }

function PlanCard({ plan }: { plan: Plan }) {
  return (
    <div className="rounded-2xl bg-neutral-900 p-5 transition hover:-translate-y-1 hover:ring-1 hover:ring-lime-400/40">
      <div className="flex items-baseline justify-between">
        <h3 className="text-lg font-bold">{plan.name}</h3>
        <span className="text-2xl font-extrabold text-lime-400">₹{plan.price_inr.toLocaleString('en-IN')}</span>
      </div>
      {plan.offer_text && <p className="mt-1 text-sm text-orange-400">{plan.offer_text}</p>}
      <ul className="mt-3 space-y-1 text-sm text-neutral-300">
        {plan.features.map((f) => (
          <li key={f}>• {f}</li>
        ))}
      </ul>
    </div>
  )
}

export default function Home() {
  const [gymName, setGymName] = useState('Fitness Club Wilson Garden')
  const [settings, setSettings] = useState<Settings | null>(null)
  const [plans, setPlans] = useState<Plan[]>([])
  const [services, setServices] = useState<{ id: string; name: string; description: string | null }[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isConfigured) {
      setError('Supabase is not configured.')
      return
    }
    ;(async () => {
      const g = await supabase.from('gyms').select('name').limit(1).single()
      const s = await supabase.from('gym_settings').select('address,phone,email,hours_text').limit(1).single()
      const p = await supabase
        .from('plans')
        .select('id,kind,name,price_inr,features,offer_text')
        .order('sort_order')
      const sv = await supabase.from('services').select('id,name,description').order('sort_order')
      if (sv.data) setServices(sv.data)
      if (g.data) setGymName(g.data.name)
      if (s.data) setSettings(s.data)
      if (p.error) setError(p.error.message)
      else setPlans((p.data as Plan[]) || [])
    })()
  }, [])

  const memberships = plans.filter((p) => p.kind === 'membership')
  const training = plans.filter((p) => p.kind === 'personal_training')
  const mapsUrl = settings?.address
    ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(settings.address)
    : null

  return (
    <main className="mx-auto max-w-xl pb-16">
      <section className="relative overflow-hidden px-5 pb-10 pt-12">
        <div className="fc-glow pointer-events-none absolute -top-16 right-[-60px] h-64 w-64 rounded-full bg-lime-400/25 blur-3xl" />
        <Dumbbell className="fc-float pointer-events-none absolute right-[-24px] top-6 w-36 opacity-20" />
        <p className="fc-fade-up relative text-sm font-semibold uppercase tracking-widest text-lime-400">Bengaluru</p>
        <h1 className="fc-fade-up fc-d1 relative mt-2 text-4xl font-black leading-tight">{gymName}</h1>
        <p className="fc-fade-up fc-d2 relative mt-3 text-neutral-400">Wilson Garden. Train with structure, consistency and support.</p>
        <div className="fc-fade-up fc-d3 relative mt-6 flex flex-wrap gap-3">
          <Link to="/register" className="fc-btn rounded-full bg-lime-400 px-6 py-3 font-bold text-black shadow-lg shadow-lime-400/20">
            Join Now
          </Link>
          <a href="#plans" className="rounded-full border border-neutral-700 px-6 py-3 font-bold">
            Explore Membership Plans
          </a>
        </div>
      </section>

      {error && <p className="mx-5 rounded bg-red-900/50 p-3 text-sm">{error}</p>}

      <section className="px-5 py-8">
        <h2 className="text-2xl font-extrabold">Our Services</h2>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {services.map((s) => (
            <div key={s.id} className="rounded-xl bg-neutral-900 p-4 text-sm font-semibold">
              {s.name}
            </div>
          ))}
        </div>
      </section>

      <section id="plans" className="px-5 py-8">
        <h2 className="text-2xl font-extrabold">Membership Plans</h2>
        <div className="mt-4 space-y-3">
          {memberships.map((p) => (
            <PlanCard key={p.id} plan={p} />
          ))}
        </div>
      </section>

      <section className="px-5 py-8">
        <h2 className="text-2xl font-extrabold">Personal Training</h2>
        <div className="mt-4 space-y-3">
          {training.map((p) => (
            <PlanCard key={p.id} plan={p} />
          ))}
        </div>
        <p className="mt-4 text-xs text-neutral-500">
          Results vary from person to person. Training and nutrition guidance is general fitness information, not medical advice.
        </p>
      </section>

      <section className="px-5 py-8">
        <h2 className="text-2xl font-extrabold">Contact</h2>
        <div className="mt-4 space-y-2 text-neutral-300">
          {settings?.address && <p>{settings.address}</p>}
          {settings?.phone && (
            <p>
              <a className="text-lime-400" href={'tel:' + settings.phone.replace(/\s/g, '')}>
                {settings.phone}
              </a>
            </p>
          )}
          {settings?.hours_text && <p>{settings.hours_text}</p>}
          {mapsUrl && (
            <a className="inline-block pt-2 font-semibold text-lime-400" href={mapsUrl} target="_blank" rel="noreferrer">
              Open in Google Maps
            </a>
          )}
        </div>
      </section>
    </main>
  )
}
