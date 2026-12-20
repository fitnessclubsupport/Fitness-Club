import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'

const todayStr = () => new Date().toLocaleDateString('en-CA')
const inp = 'w-full rounded-lg bg-neutral-800 p-2 text-sm outline-none focus:ring-2 focus:ring-lime-400'

type Row = { checked_in_at: string; profiles: { full_name: string | null; phone: string | null } | null }
type Person = { id: string; full_name: string | null; phone: string | null }

function wa(phone: string | null, name: string | null) {
  if (!phone) return null
  let d = phone.replace(/\D/g, '')
  if (d.length === 10) d = '91' + d
  const text = `Hey ${name ?? ''}! Your gym consistency streak has been interrupted. Don't give up. Your fitness journey is waiting for you. Come back stronger! 💪`
  return 'https://wa.me/' + d + '?text=' + encodeURIComponent(text)
}

export default function AdminAttendance() {
  const { session, profile, loading } = useAuth()
  const [date, setDate] = useState(todayStr())
  const [rows, setRows] = useState<Row[]>([])
  const [inactive, setInactive] = useState<Person[]>([])
  const [err, setErr] = useState<string | null>(null)
  const isAdmin = profile?.role === 'admin' && profile.status === 'active'

  useEffect(() => {
    if (!isAdmin) return
    supabase
      .from('attendance')
      .select('checked_in_at,profiles(full_name,phone)')
      .eq('attended_on', date)
      .order('checked_in_at')
      .then(({ data, error }) => {
        if (error) setErr(error.message)
        else setRows((data as unknown as Row[]) || [])
      })
  }, [isAdmin, date])

  useEffect(() => {
    if (!isAdmin) return
    ;(async () => {
      const today = todayStr()
      const since = new Date(Date.now() - 7 * 864e5).toLocaleDateString('en-CA')
      const act = await supabase.from('memberships').select('user_id').eq('status', 'active').gte('end_date', today)
      const att = await supabase.from('attendance').select('user_id').gte('attended_on', since)
      if (act.error || att.error) return setErr((act.error || att.error)!.message)
      const attended = new Set((att.data ?? []).map((a: { user_id: string }) => a.user_id))
      const ids = Array.from(new Set((act.data ?? []).map((a: { user_id: string }) => a.user_id))).filter(
        (id) => !attended.has(id)
      )
      if (ids.length === 0) return setInactive([])
      const p = await supabase.from('profiles').select('id,full_name,phone').in('id', ids)
      if (p.error) setErr(p.error.message)
      else setInactive((p.data as Person[]) || [])
    })()
  }, [isAdmin])

  if (loading || (session && !profile)) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />
  if (!isAdmin) return <p className="p-6">This area is for gym administrators only.</p>

  return (
    <main className="mx-auto max-w-2xl p-4 pb-16">
      <Link to="/admin" className="text-sm text-lime-400">← Admin</Link>
      <h1 className="mt-2 text-2xl font-black">Attendance</h1>
      {err && <p className="mt-3 rounded bg-red-900/50 p-3 text-sm">{err}</p>}

      <input type="date" className={inp + ' mt-4'} value={date} onChange={(e) => setDate(e.target.value)} />
      <p className="mt-3 text-sm text-neutral-400">{rows.length} check-ins</p>
      <div className="mt-2 space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="flex justify-between rounded-xl bg-neutral-900 p-3 text-sm">
            <span>{r.profiles?.full_name ?? 'Unknown'}</span>
            <span className="text-neutral-400">
              {new Date(r.checked_in_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
            </span>
          </div>
        ))}
      </div>

      <h2 className="mt-8 text-xl font-extrabold">Inactive for 7 days</h2>
      <p className="text-xs text-neutral-500">Active members with no check-in in the last 7 days.</p>
      <div className="mt-3 space-y-2">
        {inactive.length === 0 && <p className="text-sm text-neutral-400">No one.</p>}
        {inactive.map((p) => {
          const link = wa(p.phone, p.full_name)
          return (
            <div key={p.id} className="flex justify-between rounded-xl bg-neutral-900 p-3 text-sm">
              <span>{p.full_name ?? 'Unnamed'}</span>
              {link && (
                <a href={link} target="_blank" rel="noreferrer" className="text-lime-400 underline">
                  WhatsApp
                </a>
              )}
            </div>
          )
        })}
      </div>
    </main>
  )
}
