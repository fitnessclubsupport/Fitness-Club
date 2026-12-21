import { ReactNode, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabase'

type Plan = { id: string; kind: string; name: string; price_inr: number; features: string[]; offer_text: string | null }
type Settings = {
  address: string | null
  phone: string | null
  email: string | null
  hours_text: string | null
  about_text: string | null
  whatsapp_number: string | null
}
type Service = { id: string; name: string; description: string | null }
type Faq = { id: string; question: string; answer: string }
type Testimonial = { id: string; person_name: string; quote: string }
type Photo = { id: string; image_url: string; caption: string | null }

function Page({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-xl px-5 pb-16 pt-8">
      <h1 className="text-3xl font-black">{title}</h1>
      {intro && <p className="mt-2 text-neutral-400">{intro}</p>}
      <div className="mt-6">{children}</div>
    </main>
  )
}

function useRows<T>(table: string, columns: string, order = 'sort_order') {
  const [rows, setRows] = useState<T[]>([])
  const [ready, setReady] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    supabase
      .from(table)
      .select(columns)
      .order(order)
      .then(({ data, error }) => {
        if (error) setErr(error.message)
        setRows((data as unknown as T[]) || [])
        setReady(true)
      })
  }, [])
  return { rows, ready, err }
}

function useSettings() {
  const [s, setS] = useState<Settings | null>(null)
  useEffect(() => {
    supabase
      .from('gym_settings')
      .select('address,phone,email,hours_text,about_text,whatsapp_number')
      .limit(1)
      .single()
      .then(({ data }) => setS(data as Settings | null))
  }, [])
  return s
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-neutral-900 p-5 text-sm text-neutral-400">{children}</p>
}

function PlanCard({ plan }: { plan: Plan }) {
  return (
    <div className="rounded-2xl bg-neutral-900 p-5">
      <div className="flex items-baseline justify-between">
        <h3 className="text-lg font-bold">{plan.name}</h3>
        <span className="text-2xl font-extrabold text-lime-400">₹{plan.price_inr.toLocaleString('en-IN')}</span>
      </div>
      {plan.offer_text && <p className="mt-1 text-sm text-orange-400">{plan.offer_text}</p>}
      <ul className="mt-3 space-y-1 text-sm text-neutral-300">
        {plan.features.map((f) => <li key={f}>• {f}</li>)}
      </ul>
    </div>
  )
}

export function About() {
  const s = useSettings()
  return (
    <Page title="About the gym">
      {s?.about_text ? <p className="whitespace-pre-line leading-relaxed text-neutral-300">{s.about_text}</p> : <Empty>Details coming soon.</Empty>}
      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/register" className="rounded-full bg-lime-400 px-6 py-3 font-bold text-black">Join Now</Link>
        <Link to="/contact" className="rounded-full border border-neutral-700 px-6 py-3 font-bold">Contact us</Link>
      </div>
    </Page>
  )
}

export function Services() {
  const { rows } = useRows<Service>('services', 'id,name,description')
  return (
    <Page title="Our services">
      <div className="space-y-3">
        {rows.map((r) => (
          <div key={r.id} className="rounded-2xl bg-neutral-900 p-4">
            <p className="font-bold">{r.name}</p>
            {r.description && <p className="mt-1 text-sm text-neutral-400">{r.description}</p>}
          </div>
        ))}
        {rows.length === 0 && <Empty>Services will be listed here soon.</Empty>}
      </div>
    </Page>
  )
}

export function PlansPage() {
  const { rows } = useRows<Plan>('plans', 'id,kind,name,price_inr,features,offer_text')
  const list = rows.filter((p) => p.kind === 'membership')
  return (
    <Page title="Membership plans" intro="Pick a plan, pay by UPI and the gym activates your membership after verifying your payment.">
      <div className="space-y-3">{list.map((p) => <PlanCard key={p.id} plan={p} />)}</div>
      {list.length === 0 && <Empty>Plans will be listed here soon.</Empty>}
      <Link to="/register" className="mt-6 inline-block rounded-full bg-lime-400 px-6 py-3 font-bold text-black">Join Now</Link>
    </Page>
  )
}

export function PersonalTraining() {
  const { rows } = useRows<Plan>('plans', 'id,kind,name,price_inr,features,offer_text')
  const list = rows.filter((p) => p.kind === 'personal_training')
  return (
    <Page title="Personal training" intro="One-to-one coaching packages. Results vary from person to person.">
      <div className="space-y-3">{list.map((p) => <PlanCard key={p.id} plan={p} />)}</div>
      {list.length === 0 && <Empty>Packages will be listed here soon.</Empty>}
      <p className="mt-4 text-xs text-neutral-500">To book a package, contact the gym.</p>
      <Link to="/contact" className="mt-4 inline-block rounded-full bg-lime-400 px-6 py-3 font-bold text-black">Contact the gym</Link>
    </Page>
  )
}

export function Gallery() {
  const { rows } = useRows<Photo>('gallery_images', 'id,image_url,caption')
  return (
    <Page title="Gallery">
      <div className="grid grid-cols-2 gap-3">
        {rows.map((p) => (
          <figure key={p.id}>
            <img src={p.image_url} alt={p.caption ?? 'Gym photo'} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
            {p.caption && <figcaption className="mt-1 text-xs text-neutral-400">{p.caption}</figcaption>}
          </figure>
        ))}
      </div>
      {rows.length === 0 && <Empty>Photos coming soon.</Empty>}
    </Page>
  )
}

export function Testimonials() {
  const { rows } = useRows<Testimonial>('testimonials', 'id,person_name,quote')
  return (
    <Page title="Member stories">
      <div className="space-y-3">
        {rows.map((t) => (
          <blockquote key={t.id} className="rounded-2xl bg-neutral-900 p-5">
            <p className="text-neutral-200">“{t.quote}”</p>
            <footer className="mt-2 text-sm font-semibold text-lime-400">{t.person_name}</footer>
          </blockquote>
        ))}
      </div>
      {rows.length === 0 && <Empty>Member stories coming soon.</Empty>}
    </Page>
  )
}

export function FaqPage() {
  const { rows } = useRows<Faq>('faqs', 'id,question,answer')
  return (
    <Page title="FAQs">
      <div className="space-y-2">
        {rows.map((f) => (
          <details key={f.id} className="rounded-2xl bg-neutral-900 p-4">
            <summary className="cursor-pointer font-semibold">{f.question}</summary>
            <p className="mt-2 whitespace-pre-line text-sm text-neutral-300">{f.answer}</p>
          </details>
        ))}
      </div>
      {rows.length === 0 && <Empty>Answers coming soon.</Empty>}
    </Page>
  )
}

export function Contact() {
  const s = useSettings()
  const maps = s?.address ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.address) : null
  const wa = s?.whatsapp_number ? 'https://wa.me/' + s.whatsapp_number.replace(/\D/g, '').replace(/^(\d{10})$/, '91$1') : null
  return (
    <Page title="Contact">
      <div className="space-y-4 rounded-2xl bg-neutral-900 p-5 text-neutral-300">
        {s?.address && <p>{s.address}</p>}
        {s?.phone && (
          <p>
            <a className="font-semibold text-lime-400" href={'tel:' + s.phone.replace(/\s/g, '')}>{s.phone}</a>
          </p>
        )}
        {s?.email && (
          <p>
            <a className="text-lime-400" href={'mailto:' + s.email}>{s.email}</a>
          </p>
        )}
        {s?.hours_text && <p>{s.hours_text}</p>}
        <div className="flex flex-wrap gap-4 pt-1">
          {maps && <a className="font-semibold text-lime-400 underline" href={maps} target="_blank" rel="noreferrer">Open in Google Maps</a>}
          {wa && <a className="font-semibold text-lime-400 underline" href={wa} target="_blank" rel="noreferrer">WhatsApp us</a>}
        </div>
      </div>
      <Link to="/register" className="mt-6 inline-block rounded-full bg-lime-400 px-6 py-3 font-bold text-black">Join Now</Link>
    </Page>
  )
}
