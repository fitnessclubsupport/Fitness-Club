import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { Link, Navigate } from 'react-router-dom'
import { supabase, supabaseUrl, supabaseKey } from '../supabase'
import { useAuth } from '../auth'

type Person = { id: string; full_name: string | null; phone: string | null; email: string | null }
type Plan = { id: string; name: string; price_inr: number }
type Tab = 'payment' | 'walkin' | 'checkin' | 'dates' | 'log'
type Pay = { method: string; plan: string; txn: string; note: string }

const inp = 'w-full rounded-lg bg-neutral-800 p-2 text-sm outline-none focus:ring-2 focus:ring-lime-400'
const btn = 'rounded-full px-4 py-1.5 text-sm font-bold disabled:opacity-50'
const todayStr = () => new Date().toLocaleDateString('en-CA')
const errText = (e: unknown) => (e as { message?: string })?.message ?? 'Something went wrong'
const rupees = (n: number) => '₹' + n.toLocaleString('en-IN')

function makePassword() {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789'
  const buf = new Uint32Array(10)
  crypto.getRandomValues(buf)
  return Array.from(buf, (n) => chars[n % chars.length]).join('')
}

function Msg({ text, ok }: { text: string | null; ok?: boolean }) {
  if (!text) return null
  return <p className={'rounded p-3 text-sm ' + (ok ? 'bg-lime-400/15 text-lime-300' : 'bg-red-900/50')}>{text}</p>
}

function Picker({ people, value, onChange }: { people: Person[]; value: string; onChange: (id: string) => void }) {
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const shown = people.filter(
    (p) => !needle || [p.full_name, p.phone, p.email].some((v) => (v ?? '').toLowerCase().includes(needle))
  )
  return (
    <div className="space-y-2">
      <input className={inp} placeholder="Search member by name, phone or email" value={q} onChange={(e) => setQ(e.target.value)} />
      <select className={inp} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose a member</option>
        {shown.slice(0, 100).map((p) => (
          <option key={p.id} value={p.id}>
            {p.full_name ?? 'Unnamed'} {p.phone ? '· ' + p.phone : ''}
          </option>
        ))}
      </select>
    </div>
  )
}

function PayFields({ plans, v, set }: { plans: Plan[]; v: Pay; set: (v: Pay) => void }) {
  return (
    <div className="space-y-2">
      <select className={inp} value={v.plan} onChange={(e) => set({ ...v, plan: e.target.value })}>
        <option value="">Choose a plan</option>
        {plans.map((p) => (
          <option key={p.id} value={p.id}>{p.name} ({rupees(p.price_inr)})</option>
        ))}
      </select>
      <select className={inp} value={v.method} onChange={(e) => set({ ...v, method: e.target.value })}>
        <option>Cash</option>
        <option>UPI</option>
        <option>Card</option>
      </select>
      {v.method === 'UPI' && (
        <input className={inp} placeholder="UPI transaction ID (optional)" value={v.txn} onChange={(e) => set({ ...v, txn: e.target.value })} />
      )}
      <input className={inp} placeholder="Note (optional)" value={v.note} onChange={(e) => set({ ...v, note: e.target.value })} />
    </div>
  )
}

/* ---------- Record a payment ---------- */
function PaymentTab({ people, plans }: { people: Person[]; plans: Plan[] }) {
  const [user, setUser] = useState('')
  const [v, setV] = useState<Pay>({ method: 'Cash', plan: '', txn: '', note: '' })
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null)
  const [busy, setBusy] = useState(false)

  async function go() {
    setMsg(null)
    const plan = plans.find((p) => p.id === v.plan)
    if (!user || !plan) return setMsg({ t: 'Choose a member and a plan.', ok: false })
    if (!window.confirm(`Record ${v.method} payment of ${rupees(plan.price_inr)} for ${plan.name} and activate it now?`)) return
    setBusy(true)
    const { error } = await supabase.rpc('admin_activate_membership', {
      p_user: user, p_plan: v.plan, p_method: v.method, p_txn: v.txn || null, p_note: v.note || null
    })
    setBusy(false)
    setMsg(error ? { t: error.message, ok: false } : { t: 'Done. The membership is active.', ok: true })
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-neutral-500">
        For payments taken at the desk, renewals, or fixing a member who paid but could not submit proof. A renewal starts after the current membership ends.
      </p>
      <Picker people={people} value={user} onChange={setUser} />
      <PayFields plans={plans} v={v} set={setV} />
      <button disabled={busy} onClick={go} className={btn + ' bg-lime-400 text-black'}>Record payment and activate</button>
      <Msg text={msg?.t ?? null} ok={msg?.ok} />
    </div>
  )
}

/* ---------- Walk-in member ---------- */
function WalkInTab({ plans }: { plans: Plan[] }) {
  const [f, setF] = useState({ full_name: '', phone: '', email: '', date_of_birth: '', gender: '', password: makePassword() })
  const [v, setV] = useState<Pay>({ method: 'Cash', plan: '', txn: '', note: '' })
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null)
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  async function go() {
    setMsg(null)
    setCreated(null)
    const plan = plans.find((p) => p.id === v.plan)
    if (!f.full_name.trim() || !f.email.trim() || !f.phone.trim()) return setMsg({ t: 'Name, phone and email are required.', ok: false })
    if (f.password.length < 8) return setMsg({ t: 'Password must be at least 8 characters.', ok: false })
    if (!plan) return setMsg({ t: 'Choose a plan.', ok: false })
    if (!window.confirm(`Create ${f.full_name.trim()} and record ${v.method} ${rupees(plan.price_inr)} for ${plan.name}?`)) return
    setBusy(true)
    try {
      // A separate client so the admin stays logged in
      const temp = createClient(supabaseUrl, supabaseKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
      })
      const su = await temp.auth.signUp({
        email: f.email.trim(),
        password: f.password,
        options: {
          data: {
            full_name: f.full_name.trim(),
            phone: f.phone.trim(),
            date_of_birth: f.date_of_birth,
            gender: f.gender
          }
        }
      })
      if (su.error) throw su.error
      const uid = su.data.user?.id
      if (!uid || (su.data.user?.identities && su.data.user.identities.length === 0))
        throw new Error('An account with this email already exists. Use "Record payment" for existing members.')

      const { error } = await supabase.rpc('admin_activate_membership', {
        p_user: uid, p_plan: v.plan, p_method: v.method, p_txn: v.txn || null, p_note: v.note || 'Walk-in'
      })
      if (error) throw new Error('Account created, but activation failed: ' + error.message + '. Use the "Record payment" tab.')
      setCreated({ email: f.email.trim(), password: f.password })
      setMsg({ t: 'Member created and membership activated.', ok: true })
      setF({ full_name: '', phone: '', email: '', date_of_birth: '', gender: '', password: makePassword() })
      setV({ method: 'Cash', plan: '', txn: '', note: '' })
    } catch (e) {
      setMsg({ t: errText(e), ok: false })
    }
    setBusy(false)
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-neutral-500">
        Creates the member's login and activates their plan in one step. Give the member their email and temporary password and ask them to change it
        (My Account, then Change password).
      </p>
      <input className={inp} placeholder="Full name" value={f.full_name} onChange={set('full_name')} />
      <input className={inp} placeholder="Mobile number" inputMode="tel" value={f.phone} onChange={set('phone')} />
      <input className={inp} placeholder="Email" type="email" value={f.email} onChange={set('email')} />
      <label className="block text-xs text-neutral-400">
        Date of birth (optional)
        <input className={inp} type="date" value={f.date_of_birth} onChange={set('date_of_birth')} />
      </label>
      <select className={inp} value={f.gender} onChange={set('gender')}>
        <option value="">Gender (optional)</option>
        <option>Male</option>
        <option>Female</option>
        <option>Other</option>
        <option>Prefer not to say</option>
      </select>
      <div className="flex gap-2">
        <input className={inp} value={f.password} onChange={set('password')} aria-label="Temporary password" />
        <button onClick={() => setF({ ...f, password: makePassword() })} className={btn + ' shrink-0 border border-neutral-600'}>New</button>
      </div>
      <PayFields plans={plans} v={v} set={setV} />
      <button disabled={busy} onClick={go} className={btn + ' bg-lime-400 text-black'}>
        {busy ? 'Creating…' : 'Create member and activate'}
      </button>
      <Msg text={msg?.t ?? null} ok={msg?.ok} />
      {created && (
        <div className="rounded-xl bg-neutral-800 p-4 text-sm">
          <p className="font-bold">Give this to the member</p>
          <p className="mt-1 break-all">Email: {created.email}</p>
          <p>Temporary password: <span className="font-mono">{created.password}</span></p>
          <p className="mt-2 text-xs text-neutral-400">This password is shown only now. If email confirmation is switched on, the member must confirm their email first.</p>
        </div>
      )}
    </div>
  )
}

/* ---------- Manual check-in ---------- */
function CheckInTab({ people }: { people: Person[] }) {
  const [user, setUser] = useState('')
  const [date, setDate] = useState(todayStr())
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const min = new Date(Date.now() - 7 * 864e5).toLocaleDateString('en-CA')

  async function go() {
    setMsg(null)
    if (!user) return setMsg({ t: 'Choose a member.', ok: false })
    setBusy(true)
    const { data, error } = await supabase.rpc('admin_check_in', { p_user: user, p_date: date })
    setBusy(false)
    if (error) return setMsg({ t: error.message, ok: false })
    setMsg({ t: data === 'already' ? 'Already checked in on that day.' : 'Checked in.', ok: true })
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-neutral-500">For members whose phone is dead or who forgot to scan. Only members with a verified active membership can be checked in. Dates up to 7 days back.</p>
      <Picker people={people} value={user} onChange={setUser} />
      <input className={inp} type="date" min={min} max={todayStr()} value={date} onChange={(e) => setDate(e.target.value)} />
      <button disabled={busy} onClick={go} className={btn + ' bg-lime-400 text-black'}>Check in</button>
      <Msg text={msg?.t ?? null} ok={msg?.ok} />
    </div>
  )
}

/* ---------- Edit dates ---------- */
type MsRow = { id: string; status: string; start_date: string | null; end_date: string | null; plans: { name: string } | null }

function DateRow({ m, onSaved }: { m: MsRow; onSaved: () => void }) {
  const [s, setS] = useState(m.start_date ?? '')
  const [e, setE] = useState(m.end_date ?? '')
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null)

  async function save() {
    if (!window.confirm('Change these dates? This is recorded in the activity log.')) return
    const { error } = await supabase.rpc('admin_set_membership_dates', { p_membership: m.id, p_start: s, p_end: e, p_note: note || null })
    if (error) return setMsg({ t: error.message, ok: false })
    setMsg({ t: 'Saved', ok: true })
    onSaved()
  }

  return (
    <div className="rounded-xl bg-neutral-800 p-3 text-sm">
      <p className="font-bold">{m.plans?.name}</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <label className="text-xs text-neutral-400">Start<input className={inp} type="date" value={s} onChange={(x) => setS(x.target.value)} /></label>
        <label className="text-xs text-neutral-400">End<input className={inp} type="date" value={e} onChange={(x) => setE(x.target.value)} /></label>
      </div>
      <input className={inp + ' mt-2'} placeholder="Reason (recommended)" value={note} onChange={(x) => setNote(x.target.value)} />
      <button onClick={save} className={btn + ' mt-2 bg-lime-400 text-black'}>Save dates</button>
      <div className="mt-2"><Msg text={msg?.t ?? null} ok={msg?.ok} /></div>
    </div>
  )
}

function DatesTab({ people }: { people: Person[] }) {
  const [user, setUser] = useState('')
  const [rows, setRows] = useState<MsRow[]>([])
  const [err, setErr] = useState<string | null>(null)

  async function load(id = user) {
    if (!id) return setRows([])
    const { data, error } = await supabase
      .from('memberships')
      .select('id,status,start_date,end_date,plans(name)')
      .eq('user_id', id)
      .eq('status', 'active')
      .order('end_date', { ascending: false })
    if (error) return setErr(error.message)
    setErr(null)
    setRows((data as unknown as MsRow[]) || [])
  }
  useEffect(() => {
    load()
  }, [user])

  return (
    <div className="space-y-3">
      <p className="text-xs text-neutral-500">Fix a wrong start or end date on an active membership, for example a freeze or a data-entry mistake.</p>
      <Picker people={people} value={user} onChange={setUser} />
      <Msg text={err} />
      {rows.map((m) => <DateRow key={m.id + m.end_date} m={m} onSaved={() => load()} />)}
      {user && rows.length === 0 && <p className="text-sm text-neutral-400">No active memberships for this member.</p>}
    </div>
  )
}

/* ---------- Payments and activity log ---------- */
type PayRow = {
  id: string
  amount_inr: number
  method: string | null
  paid_on: string
  profiles: { full_name: string | null } | null
  memberships: { plans: { name: string } | null } | null
}
type Action = { id: string; action: string; admin_id: string | null; target_user: string | null; created_at: string; details: Record<string, string | number | null> | null }

const LABELS: Record<string, string> = {
  activate_membership: 'Recorded payment and activated membership',
  manual_check_in: 'Manual check-in',
  set_dates: 'Changed membership dates',
  void_payment: 'Voided a payment',
  view_private: 'Viewed emergency and health information'
}

function LogTab() {
  const [pays, setPays] = useState<PayRow[]>([])
  const [acts, setActs] = useState<Action[]>([])
  const [names, setNames] = useState<Record<string, string>>({})
  const [err, setErr] = useState<string | null>(null)

  async function load() {
    const p = await supabase
      .from('payments')
      .select('id,amount_inr,method,paid_on,profiles!payments_user_id_fkey(full_name),memberships(plans(name))')
      .eq('status', 'verified')
      .order('paid_on', { ascending: false })
      .limit(30)
    const a = await supabase
      .from('admin_actions')
      .select('id,action,admin_id,target_user,created_at,details')
      .order('created_at', { ascending: false })
      .limit(50)
    if (p.error || a.error) return setErr((p.error || a.error)!.message)
    setErr(null)
    setPays((p.data as unknown as PayRow[]) || [])
    const list = (a.data as Action[]) || []
    setActs(list)
    const ids = Array.from(new Set(list.flatMap((x) => [x.admin_id, x.target_user]).filter((x): x is string => !!x)))
    if (ids.length) {
      const n = await supabase.from('profiles').select('id,full_name').in('id', ids)
      setNames(Object.fromEntries((n.data ?? []).map((x: { id: string; full_name: string | null }) => [x.id, x.full_name ?? 'Unnamed'])))
    }
  }
  useEffect(() => {
    load()
  }, [])

  async function voidIt(p: PayRow) {
    const reason = window.prompt('Reason for voiding this payment? The membership will be cancelled.')
    if (reason === null) return
    const { error } = await supabase.rpc('admin_void_payment', { p_payment: p.id, p_reason: reason })
    if (error) return setErr(error.message)
    load()
  }

  return (
    <div className="space-y-5">
      <Msg text={err} />
      <div>
        <h3 className="mb-2 font-extrabold">Recent verified payments</h3>
        <div className="space-y-2">
          {pays.map((p) => (
            <div key={p.id} className="rounded-xl bg-neutral-800 p-3 text-sm">
              <div className="flex justify-between">
                <span className="font-bold">{p.profiles?.full_name ?? 'Unknown'}</span>
                <span className="text-lime-400">{rupees(p.amount_inr)}</span>
              </div>
              <p className="text-neutral-400">{p.memberships?.plans?.name} · {p.method ?? '–'} · {p.paid_on}</p>
              <button onClick={() => voidIt(p)} className="mt-1 text-xs text-red-300 underline">Void this payment</button>
            </div>
          ))}
          {pays.length === 0 && <p className="text-sm text-neutral-400">None.</p>}
        </div>
      </div>
      <div>
        <h3 className="mb-2 font-extrabold">Admin activity (latest 50)</h3>
        <div className="space-y-2">
          {acts.map((a) => (
            <div key={a.id} className="rounded-xl bg-neutral-800 p-3 text-sm">
              <p className="font-semibold">{LABELS[a.action] ?? a.action}</p>
              <p className="text-neutral-400">
                {names[a.admin_id ?? ''] ?? 'Admin'}
                {a.target_user ? ' → ' + (names[a.target_user] ?? 'member') : ''}
              </p>
              {a.details?.reason && <p className="text-neutral-300">Reason: {a.details.reason}</p>}
              {a.action === 'set_dates' && a.details && (
                <p className="text-neutral-300">
                  {a.details.old_start} → {a.details.new_start}, {a.details.old_end} → {a.details.new_end}
                </p>
              )}
              <p className="text-xs text-neutral-500">{new Date(a.created_at).toLocaleString('en-IN')}</p>
            </div>
          ))}
          {acts.length === 0 && <p className="text-sm text-neutral-400">Nothing yet.</p>}
        </div>
      </div>
    </div>
  )
}

/* ---------- shell ---------- */
const TABS: [Tab, string][] = [
  ['payment', 'Record payment'],
  ['walkin', 'Walk-in member'],
  ['checkin', 'Manual check-in'],
  ['dates', 'Edit dates'],
  ['log', 'Payments and log']
]

export default function AdminTools() {
  const { session, profile, loading } = useAuth()
  const [tab, setTab] = useState<Tab>('payment')
  const [people, setPeople] = useState<Person[]>([])
  const [plans, setPlans] = useState<Plan[]>([])
  const [err, setErr] = useState<string | null>(null)
  const isAdmin = profile?.role === 'admin' && profile.status === 'active'

  useEffect(() => {
    if (!isAdmin) return
    ;(async () => {
      const [p, pl] = await Promise.all([
        supabase.from('profiles').select('id,full_name,phone,email').eq('role', 'member').not('status', 'in', '("rejected")').order('full_name').limit(1000),
        supabase.from('plans').select('id,name,price_inr').eq('kind', 'membership').eq('active', true).order('sort_order')
      ])
      if (p.error || pl.error) return setErr((p.error || pl.error)!.message)
      setPeople((p.data as Person[]) || [])
      setPlans((pl.data as Plan[]) || [])
    })()
  }, [isAdmin, tab])

  if (loading || (session && !profile)) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />
  if (!isAdmin) return <p className="p-6">This area is for gym administrators only.</p>

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4 pb-16">
      <Link to="/admin" className="text-sm text-lime-400">← Admin</Link>
      <h1 className="text-2xl font-black">Admin tools</h1>
      <div className="flex gap-2 overflow-x-auto">
        {TABS.map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={'whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold ' + (tab === k ? 'bg-lime-400 text-black' : 'bg-neutral-900 text-neutral-300')}
          >
            {label}
          </button>
        ))}
      </div>
      <Msg text={err} />
      <div className="rounded-2xl bg-neutral-900 p-4">
        {tab === 'payment' && <PaymentTab people={people} plans={plans} />}
        {tab === 'walkin' && <WalkInTab plans={plans} />}
        {tab === 'checkin' && <CheckInTab people={people} />}
        {tab === 'dates' && <DatesTab people={people} />}
        {tab === 'log' && <LogTab />}
      </div>
    </main>
  )
}
