import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'

type Tab = 'today' | 'checkin' | 'members'
type Person = { id: string; full_name: string | null; phone: string | null; email: string | null }
type Row = { checked_in_at: string; profiles: { full_name: string | null; phone: string | null } | null }

const inp = 'w-full rounded-lg bg-neutral-800 p-2 text-sm outline-none focus:ring-2 focus:ring-lime-400'
const btn = 'rounded-full px-4 py-1.5 text-sm font-bold disabled:opacity-50'
const todayStr = () => new Date().toLocaleDateString('en-CA')

function matches(p: Person, q: string) {
  const n = q.trim().toLowerCase()
  return !n || [p.full_name, p.phone, p.email].some((v) => (v ?? '').toLowerCase().includes(n))
}

function Today() {
  const [rows, setRows] = useState<Row[]>([])
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    supabase
      .from('attendance')
      .select('checked_in_at,profiles(full_name,phone)')
      .eq('attended_on', todayStr())
      .order('checked_in_at', { ascending: false })
      .then(({ data, error }) => (error ? setErr(error.message) : setRows((data as unknown as Row[]) || [])))
  }, [])
  return (
    <div className="space-y-2">
      <p className="text-sm text-neutral-400">{rows.length} check-ins today</p>
      {err && <p className="rounded bg-red-900/50 p-3 text-sm">{err}</p>}
      {rows.map((r, i) => (
        <div key={i} className="flex justify-between rounded-xl bg-neutral-900 p-3 text-sm">
          <span>{r.profiles?.full_name ?? 'Unknown'}</span>
          <span className="text-neutral-400">{new Date(r.checked_in_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span>
        </div>
      ))}
    </div>
  )
}

function CheckIn({ people }: { people: Person[] }) {
  const [q, setQ] = useState('')
  const [user, setUser] = useState('')
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null)
  const [busy, setBusy] = useState(false)

  async function go() {
    setMsg(null)
    if (!user) return setMsg({ t: 'Choose a member.', ok: false })
    setBusy(true)
    const { data, error } = await supabase.rpc('admin_check_in', { p_user: user, p_date: todayStr() })
    setBusy(false)
    setMsg(error ? { t: error.message, ok: false } : { t: data === 'already' ? 'Already checked in today.' : 'Checked in.', ok: true })
  }

  return (
    <div className="space-y-3 rounded-2xl bg-neutral-900 p-4">
      <p className="text-xs text-neutral-500">For members whose phone is dead or who forgot to scan. Only members with a verified active membership can be checked in.</p>
      <input className={inp} placeholder="Search by name, phone or email" value={q} onChange={(e) => setQ(e.target.value)} />
      <select className={inp} value={user} onChange={(e) => setUser(e.target.value)}>
        <option value="">Choose a member</option>
        {people.filter((p) => matches(p, q)).slice(0, 100).map((p) => (
          <option key={p.id} value={p.id}>{p.full_name ?? 'Unnamed'} {p.phone ? '· ' + p.phone : ''}</option>
        ))}
      </select>
      <button disabled={busy} onClick={go} className={btn + ' bg-lime-400 text-black'}>Check in</button>
      {msg && <p className={'rounded p-3 text-sm ' + (msg.ok ? 'bg-lime-400/15 text-lime-300' : 'bg-red-900/50')}>{msg.t}</p>}
    </div>
  )
}

function Members({ people }: { people: Person[] }) {
  const [q, setQ] = useState('')
  const [until, setUntil] = useState<Record<string, string>>({})

  useEffect(() => {
    const today = todayStr()
    supabase
      .from('memberships')
      .select('user_id,end_date')
      .eq('status', 'active')
      .gte('end_date', today)
      .limit(3000)
      .then(({ data }) => {
        const m: Record<string, string> = {}
        for (const r of (data as { user_id: string; end_date: string }[]) || []) if (!m[r.user_id] || r.end_date > m[r.user_id]) m[r.user_id] = r.end_date
        setUntil(m)
      })
  }, [])

  const shown = people.filter((p) => matches(p, q))
  return (
    <div className="space-y-2">
      <input className={inp} placeholder="Search by name, phone or email" value={q} onChange={(e) => setQ(e.target.value)} />
      <p className="text-xs text-neutral-500">{shown.length} members</p>
      {shown.slice(0, 200).map((p) => (
        <Link key={p.id} to={'/admin/member/' + p.id} className="block rounded-xl bg-neutral-900 p-3 text-sm">
          <div className="flex justify-between">
            <span className="font-bold">{p.full_name ?? 'Unnamed'}</span>
            <span className={until[p.id] ? 'text-lime-400' : 'text-orange-400'}>{until[p.id] ? 'until ' + until[p.id] : 'no active plan'}</span>
          </div>
          <p className="text-neutral-400">{p.phone}</p>
        </Link>
      ))}
    </div>
  )
}

export default function Staff() {
  const { session, profile, loading } = useAuth()
  const [tab, setTab] = useState<Tab>('today')
  const [people, setPeople] = useState<Person[]>([])
  const [err, setErr] = useState<string | null>(null)
  const ok = (profile?.role === 'admin' || profile?.role === 'staff') && profile.status === 'active'

  useEffect(() => {
    if (!ok) return
    supabase
      .from('profiles')
      .select('id,full_name,phone,email')
      .eq('role', 'member')
      .not('status', 'in', '("rejected")')
      .order('full_name')
      .limit(1000)
      .then(({ data, error }) => (error ? setErr(error.message) : setPeople((data as Person[]) || [])))
  }, [ok])

  if (loading || (session && !profile)) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />
  if (!ok) return <p className="p-6">This area is for gym staff only.</p>

  const TABS: [Tab, string][] = [['today', 'Today'], ['checkin', 'Check in'], ['members', 'Members']]
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4 pb-16">
      <h1 className="text-2xl font-black">Front desk</h1>
      <div className="flex flex-wrap gap-2">
        {TABS.map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={'rounded-full px-4 py-1.5 text-sm font-semibold ' + (tab === k ? 'bg-lime-400 text-black' : 'bg-neutral-900 text-neutral-300')}
          >
            {label}
          </button>
        ))}
        <Link to="/admin/gate" className="rounded-full border border-neutral-600 px-4 py-1.5 text-sm font-semibold">Gate QR screen</Link>
      </div>
      {err && <p className="rounded bg-red-900/50 p-3 text-sm">{err}</p>}
      {tab === 'today' && <Today />}
      {tab === 'checkin' && <CheckIn people={people} />}
      {tab === 'members' && <Members people={people} />}
    </main>
  )
}
