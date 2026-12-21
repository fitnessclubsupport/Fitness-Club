import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'

type Tab = 'overview' | 'payments' | 'members' | 'plans' | 'settings'

const inp = 'w-full rounded-lg bg-neutral-800 p-2 text-sm outline-none focus:ring-2 focus:ring-lime-400'
const btn = 'rounded-full px-4 py-1.5 text-sm font-bold disabled:opacity-50'
const todayStr = () => new Date().toLocaleDateString('en-CA')
const rupees = (n: number) => '₹' + n.toLocaleString('en-IN')

function waLink(phone: string | null, text: string) {
  if (!phone) return null
  let d = phone.replace(/\D/g, '')
  if (d.length === 10) d = '91' + d
  return 'https://wa.me/' + d + '?text=' + encodeURIComponent(text)
}

/* ---------------- Overview ---------------- */
function Overview() {
  const [s, setS] = useState<Record<string, number> | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    ;(async () => {
      const today = todayStr()
      const in7 = new Date(Date.now() + 7 * 864e5).toLocaleDateString('en-CA')
      const monthStart = today.slice(0, 8) + '01'
      const head = { count: 'exact' as const, head: true }
      const r = await Promise.all([
        supabase.from('profiles').select('id', head).eq('role', 'member'),
        supabase.from('memberships').select('id', head).eq('status', 'active').gte('end_date', today),
        supabase.from('payments').select('id', head).eq('status', 'claimed'),
        supabase.from('memberships').select('id', head).eq('status', 'pending'),
        supabase.from('memberships').select('id', head).eq('status', 'active').lt('end_date', today),
        supabase.from('memberships').select('id', head).eq('status', 'active').gte('end_date', today).lte('end_date', in7),
        supabase.from('attendance').select('id', head).eq('attended_on', today),
        supabase.from('payments').select('amount_inr').eq('status', 'verified').gte('paid_on', monthStart)
      ])
      const bad = r.find((x) => x.error)
      if (bad?.error) return setErr(bad.error.message)
      const revenue = (r[7].data ?? []).reduce((a: number, p: { amount_inr: number }) => a + p.amount_inr, 0)
      setS({
        members: r[0].count ?? 0,
        active: r[1].count ?? 0,
        toVerify: r[2].count ?? 0,
        unpaid: r[3].count ?? 0,
        expired: r[4].count ?? 0,
        renewing: r[5].count ?? 0,
        today: r[6].count ?? 0,
        revenue
      })
    })()
  }, [])

  if (err) return <p className="rounded bg-red-900/50 p-3 text-sm">{err}</p>
  if (!s) return <p>Loading…</p>

  const cards: [string, string | number][] = [
    ['Total members', s.members],
    ['Active memberships', s.active],
    ['Payments to verify', s.toVerify],
    ['Unpaid requests', s.unpaid],
    ['Expired', s.expired],
    ['Renewals in 7 days', s.renewing],
    ["Today's attendance", s.today],
    ['Verified revenue this month', rupees(s.revenue)]
  ]
  return (
    <div className="grid grid-cols-2 gap-3">
      {cards.map(([label, value]) => (
        <div key={label} className="rounded-2xl bg-neutral-900 p-4">
          <p className="text-xs text-neutral-400">{label}</p>
          <p className="mt-1 text-2xl font-black text-lime-400">{value}</p>
        </div>
      ))}
    </div>
  )
}

/* ---------------- Payments ---------------- */
type PayRow = {
  id: string
  amount_inr: number
  txn_id: string | null
  proof_path: string | null
  paid_on: string
  status: string
  note: string | null
  profiles: { full_name: string | null; phone: string | null } | null
  memberships: { plans: { name: string } | null } | null
}

function Payments() {
  const [filter, setFilter] = useState('claimed')
  const [rows, setRows] = useState<PayRow[]>([])
  const [shot, setShot] = useState<{ id: string; url: string } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function load() {
    const { data, error } = await supabase
      .from('payments')
      .select(
        'id,amount_inr,txn_id,proof_path,paid_on,status,note,profiles!payments_user_id_fkey(full_name,phone),memberships(plans(name))'
      )
      .eq('status', filter)
      .order('paid_on', { ascending: false })
      .limit(100)
    if (error) setErr(error.message)
    else {
      setErr(null)
      setRows((data as unknown as PayRow[]) || [])
    }
  }
  useEffect(() => {
    load()
    setShot(null)
  }, [filter])

  async function view(p: PayRow) {
    if (!p.proof_path) return
    const { data, error } = await supabase.storage.from('payment-proofs').createSignedUrl(p.proof_path, 300)
    if (error) return setErr(error.message)
    setShot({ id: p.id, url: data.signedUrl })
  }
  async function verify(p: PayRow) {
    if (!window.confirm('Verify this payment and activate the membership?')) return
    setBusy(true)
    const { error } = await supabase.rpc('verify_payment', { p_payment: p.id })
    setBusy(false)
    if (error) return setErr(error.message)
    load()
  }
  async function reject(p: PayRow) {
    const reason = window.prompt('Reason for rejecting (the member will need to pay again):')
    if (reason === null) return
    setBusy(true)
    const { error } = await supabase.rpc('reject_payment', { p_payment: p.id, p_reason: reason })
    setBusy(false)
    if (error) return setErr(error.message)
    load()
  }

  return (
    <div>
      <select className={inp + ' mb-3'} value={filter} onChange={(e) => setFilter(e.target.value)}>
        <option value="claimed">Waiting for verification</option>
        <option value="verified">Verified</option>
        <option value="rejected">Rejected</option>
      </select>
      {err && <p className="mb-3 rounded bg-red-900/50 p-3 text-sm">{err}</p>}
      {rows.length === 0 && <p className="text-neutral-400">Nothing here.</p>}
      <div className="space-y-3">
        {rows.map((p) => (
          <div key={p.id} className="rounded-2xl bg-neutral-900 p-4 text-sm">
            <div className="flex justify-between">
              <p className="font-bold">{p.profiles?.full_name ?? 'Unknown'}</p>
              <p className="font-bold text-lime-400">{rupees(p.amount_inr)}</p>
            </div>
            <p className="text-neutral-400">{p.profiles?.phone}</p>
            <p className="mt-1">{p.memberships?.plans?.name}</p>
            <p className="break-all text-neutral-300">Txn ID: {p.txn_id}</p>
            <p className="text-neutral-500">Submitted {p.paid_on}</p>
            {p.note && <p className="text-orange-400">Note: {p.note}</p>}
            {p.proof_path && (
              <button onClick={() => view(p)} className="mt-2 text-lime-400 underline">
                View screenshot
              </button>
            )}
            {shot?.id === p.id && <img src={shot.url} alt="Payment screenshot" className="mt-2 max-h-96 rounded-lg" />}
            {p.status === 'claimed' && (
              <div className="mt-3 flex gap-2">
                <button disabled={busy} onClick={() => verify(p)} className={btn + ' bg-lime-400 text-black'}>
                  Verify
                </button>
                <button disabled={busy} onClick={() => reject(p)} className={btn + ' border border-red-500 text-red-400'}>
                  Reject
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------------- Members ---------------- */
type Member = { id: string; full_name: string | null; phone: string | null; email: string | null; status: string }
type Ms = { user_id: string; status: string; end_date: string | null; requested_at: string; plans: { name: string } | null }

function Members() {
  const [people, setPeople] = useState<Member[]>([])
  const [latest, setLatest] = useState<Record<string, Ms>>({})
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')
  const [err, setErr] = useState<string | null>(null)

  async function load() {
    const p = await supabase
      .from('profiles')
      .select('id,full_name,phone,email,status')
      .eq('role', 'member')
      .order('full_name')
      .limit(1000)
    const m = await supabase
      .from('memberships')
      .select('user_id,status,end_date,requested_at,plans(name)')
      .order('requested_at', { ascending: false })
      .limit(3000)
    if (p.error || m.error) return setErr((p.error || m.error)!.message)
    setErr(null)
    setPeople((p.data as Member[]) || [])
    const map: Record<string, Ms> = {}
    for (const row of (m.data as unknown as Ms[]) || []) if (!map[row.user_id]) map[row.user_id] = row
    setLatest(map)
  }
  useEffect(() => {
    load()
  }, [])

  const today = todayStr()
  function derived(p: Member) {
    if (p.status === 'suspended') return 'suspended'
    const m = latest[p.id]
    if (!m) return 'no membership'
    if (m.status === 'active' && m.end_date && m.end_date < today) return 'expired'
    return m.status
  }

  async function toggle(p: Member) {
    const next = p.status === 'suspended' ? 'active' : 'suspended'
    if (!window.confirm(next === 'suspended' ? 'Suspend this member?' : 'Reactivate this member?')) return
    const { error } = await supabase.from('profiles').update({ status: next }).eq('id', p.id)
    if (error) return setErr(error.message)
    load()
  }

  const needle = q.trim().toLowerCase()
  const shown = people.filter((p) => {
    if (filter !== 'all' && derived(p) !== filter) return false
    if (!needle) return true
    return [p.full_name, p.phone, p.email].some((v) => (v ?? '').toLowerCase().includes(needle))
  })

  return (
    <div>
      <input className={inp + ' mb-2'} placeholder="Search name, phone or email" value={q} onChange={(e) => setQ(e.target.value)} />
      <select className={inp + ' mb-3'} value={filter} onChange={(e) => setFilter(e.target.value)}>
        <option value="all">All</option>
        <option value="active">Active</option>
        <option value="payment_submitted">Payment submitted</option>
        <option value="pending">Unpaid request</option>
        <option value="expired">Expired</option>
        <option value="suspended">Suspended</option>
      </select>
      {err && <p className="mb-3 rounded bg-red-900/50 p-3 text-sm">{err}</p>}
      <p className="mb-2 text-xs text-neutral-500">{shown.length} members</p>
      <div className="space-y-3">
        {shown.map((p) => {
          const m = latest[p.id]
          const st = derived(p)
          const wa = waLink(
            p.phone,
            st === 'expired' || (m?.end_date ?? '') !== ''
              ? `Hi ${p.full_name ?? ''}, this is Fitness Club Wilson Garden. Your membership${m?.end_date ? ' ends on ' + m.end_date : ''}. Please renew to keep training with us.`
              : `Hi ${p.full_name ?? ''}, this is Fitness Club Wilson Garden.`
          )
          return (
            <div key={p.id} className="rounded-2xl bg-neutral-900 p-4 text-sm">
              <div className="flex justify-between">
                <p className="font-bold">{p.full_name ?? 'Unnamed'}</p>
                <p className="capitalize text-lime-400">{st.replace('_', ' ')}</p>
              </div>
              <p className="text-neutral-400">{p.phone} {p.email && '· ' + p.email}</p>
              {m && (
                <p className="mt-1 text-neutral-300">
                  {m.plans?.name}
                  {m.end_date && ' · until ' + m.end_date}
                </p>
              )}
              <div className="mt-3 flex gap-3">
                {wa && (
                  <a href={wa} target="_blank" rel="noreferrer" className="text-lime-400 underline">
                    WhatsApp
                  </a>
                )}
                <Link to={'/admin/member/' + p.id} className="text-lime-400 underline">
                  Details
                </Link>
                <button onClick={() => toggle(p)} className="text-neutral-300 underline">
                  {p.status === 'suspended' ? 'Reactivate' : 'Suspend'}
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ---------------- Plans ---------------- */
type PlanT = {
  id: string
  kind: string
  name: string
  price_inr: number
  duration_days: number | null
  offer_text: string | null
  features: string[]
  active: boolean
}

function PlanRow({ plan, onSaved }: { plan: PlanT; onSaved: () => void }) {
  const [name, setName] = useState(plan.name)
  const [price, setPrice] = useState(String(plan.price_inr))
  const [days, setDays] = useState(plan.duration_days == null ? '' : String(plan.duration_days))
  const [offer, setOffer] = useState(plan.offer_text ?? '')
  const [features, setFeatures] = useState(plan.features.join('\n'))
  const [active, setActive] = useState(plan.active)
  const [msg, setMsg] = useState<string | null>(null)

  async function save() {
    const p = Number(price)
    if (!Number.isInteger(p) || p < 0) return setMsg('Price must be a whole number.')
    const { error } = await supabase
      .from('plans')
      .update({
        name: name.trim(),
        price_inr: p,
        duration_days: days === '' ? null : Number(days),
        offer_text: offer.trim() || null,
        features: features.split('\n').map((s) => s.trim()).filter(Boolean),
        active
      })
      .eq('id', plan.id)
    if (error) return setMsg(error.message)
    setMsg('Saved')
    onSaved()
  }

  return (
    <div className="rounded-2xl bg-neutral-900 p-4 text-sm">
      <p className="mb-2 text-xs uppercase text-neutral-500">{plan.kind.replace('_', ' ')}</p>
      <div className="space-y-2">
        <input className={inp} value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" />
        <div className="flex gap-2">
          <input className={inp} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Price ₹" inputMode="numeric" />
          <input className={inp} value={days} onChange={(e) => setDays(e.target.value)} placeholder="Days (blank for sessions)" inputMode="numeric" />
        </div>
        <input className={inp} value={offer} onChange={(e) => setOffer(e.target.value)} placeholder="Offer text (optional)" />
        <textarea className={inp} rows={4} value={features} onChange={(e) => setFeatures(e.target.value)} placeholder="One feature per line" />
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Shown on website
        </label>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button onClick={save} className={btn + ' bg-lime-400 text-black'}>Save</button>
        {msg && <span className="text-neutral-300">{msg}</span>}
      </div>
    </div>
  )
}

function Plans() {
  const [plans, setPlans] = useState<PlanT[]>([])
  const [err, setErr] = useState<string | null>(null)

  async function load() {
    const { data, error } = await supabase.from('plans').select('*').order('sort_order')
    if (error) setErr(error.message)
    else setPlans((data as PlanT[]) || [])
  }
  useEffect(() => {
    load()
  }, [])

  async function add(kind: string) {
    const g = await supabase.from('gyms').select('id').limit(1).single()
    if (g.error) return setErr(g.error.message)
    const { error } = await supabase.from('plans').insert({
      gym_id: g.data.id,
      kind,
      name: 'New plan',
      price_inr: 0,
      duration_days: kind === 'membership' ? 30 : null,
      sort_order: 100,
      active: false
    })
    if (error) return setErr(error.message)
    load()
  }

  return (
    <div className="space-y-3">
      {err && <p className="rounded bg-red-900/50 p-3 text-sm">{err}</p>}
      {plans.map((p) => (
        <PlanRow key={p.id + p.price_inr + p.name} plan={p} onSaved={load} />
      ))}
      <div className="flex gap-2">
        <button onClick={() => add('membership')} className={btn + ' border border-neutral-600'}>+ Membership plan</button>
        <button onClick={() => add('personal_training')} className={btn + ' border border-neutral-600'}>+ Training package</button>
      </div>
    </div>
  )
}

/* ---------------- Settings ---------------- */
type SettingsT = {
  gym_id: string
  address: string | null
  phone: string | null
  email: string | null
  upi_id: string | null
  hours_text: string | null
  whatsapp_number: string | null
}

function Settings() {
  const [s, setS] = useState<SettingsT | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('gym_settings')
      .select('*')
      .limit(1)
      .single()
      .then(({ data, error }) => (error ? setMsg(error.message) : setS(data as SettingsT)))
  }, [])

  if (!s) return <p>{msg ?? 'Loading…'}</p>

  const field = (k: keyof SettingsT, label: string) => (
    <label className="block text-sm text-neutral-400">
      {label}
      <input
        className={inp + ' mt-1'}
        value={(s[k] as string | null) ?? ''}
        onChange={(e) => setS({ ...s, [k]: e.target.value })}
      />
    </label>
  )

  async function save() {
    const { error } = await supabase
      .from('gym_settings')
      .update({
        address: s!.address || null,
        phone: s!.phone || null,
        email: s!.email || null,
        upi_id: s!.upi_id?.trim() || null,
        hours_text: s!.hours_text || null,
        whatsapp_number: s!.whatsapp_number || null
      })
      .eq('gym_id', s!.gym_id)
    setMsg(error ? error.message : 'Saved')
  }

  return (
    <div className="space-y-3">
      {field('upi_id', 'UPI ID for payments')}
      {field('phone', 'Phone')}
      {field('whatsapp_number', 'WhatsApp number')}
      {field('email', 'Email')}
      {field('address', 'Address')}
      {field('hours_text', 'Opening hours (shown on website; leave blank until confirmed)')}
      <div className="flex items-center gap-3">
        <button onClick={save} className={btn + ' bg-lime-400 text-black'}>Save</button>
        {msg && <span className="text-sm text-neutral-300">{msg}</span>}
      </div>
    </div>
  )
}

/* ---------------- Shell ---------------- */
const TABS: [Tab, string][] = [
  ['overview', 'Overview'],
  ['payments', 'Payments'],
  ['members', 'Members'],
  ['plans', 'Plans'],
  ['settings', 'Settings']
]

export default function Admin() {
  const { session, profile, loading } = useAuth()
  const [tab, setTab] = useState<Tab>('overview')

  if (loading) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />
  if (!profile) return <p className="p-6">Loading…</p>
  if (profile.role !== 'admin' || profile.status !== 'active')
    return <p className="p-6">This area is for gym administrators only.</p>

  return (
    <main className="mx-auto max-w-2xl p-4 pb-16">
      <h1 className="text-2xl font-black">Admin</h1>
      <div className="mt-3 flex flex-wrap gap-3 text-sm">
        <Link to="/admin/gate" className="rounded-full bg-lime-400 px-4 py-1.5 font-bold text-black">Gate QR screen</Link>
        <Link to="/admin/attendance" className="rounded-full border border-neutral-600 px-4 py-1.5 font-bold">Attendance</Link>
        <Link to="/admin/workouts" className="rounded-full border border-neutral-600 px-4 py-1.5 font-bold">Workouts</Link>
        <Link to="/admin/routines" className="rounded-full border border-neutral-600 px-4 py-1.5 font-bold">Routines</Link>
        <Link to="/admin/renewals" className="rounded-full border border-neutral-600 px-4 py-1.5 font-bold">Renewals</Link>
        <Link to="/admin/content" className="rounded-full border border-neutral-600 px-4 py-1.5 font-bold">Website content</Link>
        <Link to="/admin/tools" className="rounded-full border border-neutral-600 px-4 py-1.5 font-bold">Admin tools</Link>
      </div>
      <div className="my-4 flex gap-2 overflow-x-auto">
        {TABS.map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={
              'whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold ' +
              (tab === k ? 'bg-lime-400 text-black' : 'bg-neutral-900 text-neutral-300')
            }
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'overview' && <Overview />}
      {tab === 'payments' && <Payments />}
      {tab === 'members' && <Members />}
      {tab === 'plans' && <Plans />}
      {tab === 'settings' && <Settings />}
    </main>
  )
}
