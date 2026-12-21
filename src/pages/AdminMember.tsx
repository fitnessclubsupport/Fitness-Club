import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'
import WeightChart, { WeightPoint } from '../components/WeightChart'

type P = {
  full_name: string | null
  phone: string | null
  email: string | null
  date_of_birth: string | null
  gender: string | null
  height_cm: number | null
  status: string
  photo_path: string | null
}
type Priv = {
  blood_group: string | null
  emergency_name: string | null
  emergency_phone: string | null
  medical_conditions: string | null
  allergies: string | null
}
type Ms = { status: string; start_date: string | null; end_date: string | null; plans: { name: string } | null }
type Sess = {
  id: string
  completed_at: string
  duration_seconds: number
  exercises_completed: number
  sets_completed: number
  total_reps: number
  workout_categories: { name: string } | null
  routines: { name: string } | null
}

const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

function Row({ k, v }: { k: string; v: string | number | null | undefined }) {
  return (
    <div className="flex justify-between gap-4 py-1 text-sm">
      <span className="text-neutral-400">{k}</span>
      <span className="text-right">{v === null || v === undefined || v === '' ? '–' : v}</span>
    </div>
  )
}

export default function AdminMember() {
  const { id } = useParams()
  const { session, profile, loading } = useAuth()
  const [p, setP] = useState<P | null>(null)
  const [priv, setPriv] = useState<Priv | null>(null)
  const [ms, setMs] = useState<Ms[]>([])
  const [att, setAtt] = useState<string[]>([])
  const [sess, setSess] = useState<Sess[]>([])
  const [weights, setWeights] = useState<WeightPoint[]>([])
  const [photo, setPhoto] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const isAdmin = profile?.role === 'admin' && profile.status === 'active'

  useEffect(() => {
    if (!isAdmin || !id) return
    ;(async () => {
      const since = new Date(Date.now() - 60 * 864e5).toLocaleDateString('en-CA')
      const [a, b, c, d, e, f] = await Promise.all([
        supabase.from('profiles').select('full_name,phone,email,date_of_birth,gender,height_cm,status,photo_path').eq('id', id).single(),
        supabase.from('member_private').select('blood_group,emergency_name,emergency_phone,medical_conditions,allergies').eq('user_id', id).maybeSingle(),
        supabase.from('memberships').select('status,start_date,end_date,plans(name)').eq('user_id', id).order('requested_at', { ascending: false }).limit(10),
        supabase.from('attendance').select('attended_on').eq('user_id', id).gte('attended_on', since).order('attended_on', { ascending: false }),
        supabase
          .from('workout_sessions')
          .select('id,completed_at,duration_seconds,exercises_completed,sets_completed,total_reps,workout_categories(name),routines(name)')
          .eq('user_id', id)
          .order('completed_at', { ascending: false })
          .limit(10),
        supabase.from('weight_logs').select('logged_on,weight_kg').eq('user_id', id).order('logged_on')
      ])
      const bad = a.error || b.error || c.error || d.error || e.error || f.error
      if (bad) setErr(bad.message)
      setP((a.data as P) ?? null)
      setPriv((b.data as Priv) ?? null)
      setMs((c.data as unknown as Ms[]) || [])
      setAtt(((d.data as { attended_on: string }[]) || []).map((r) => r.attended_on))
      setSess((e.data as unknown as Sess[]) || [])
      setWeights(((f.data as WeightPoint[]) || []).map((r) => ({ ...r, weight_kg: Number(r.weight_kg) })))
      if (a.data?.photo_path) {
        const s = await supabase.storage.from('profile-photos').createSignedUrl(a.data.photo_path, 600)
        if (s.data) setPhoto(s.data.signedUrl)
      }
      setReady(true)
    })()
  }, [isAdmin, id])

  if (loading || (session && !profile)) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />
  if (!isAdmin) return <p className="p-6">This area is for gym administrators only.</p>
  if (!ready) return <p className="p-6">Loading…</p>
  if (!p) return <p className="p-6">Member not found.</p>

  return (
    <main className="mx-auto max-w-2xl space-y-5 p-4 pb-16">
      <Link to="/admin" className="text-sm text-lime-400">← Admin</Link>
      {err && <p className="rounded bg-red-900/50 p-3 text-sm">{err}</p>}

      <section className="flex items-center gap-4 rounded-3xl bg-neutral-900 p-5">
        {photo ? (
          <img src={photo} alt="Member" className="h-20 w-20 rounded-full object-cover" />
        ) : (
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-neutral-800 text-3xl font-black text-lime-400">
            {(p.full_name ?? '?').slice(0, 1).toUpperCase()}
          </div>
        )}
        <div>
          <h1 className="text-2xl font-black">{p.full_name ?? 'Unnamed'}</h1>
          <p className="text-sm capitalize text-neutral-400">Account: {p.status}</p>
        </div>
      </section>

      <section className="rounded-3xl bg-neutral-900 p-5">
        <h2 className="mb-2 text-lg font-extrabold">Details</h2>
        <Row k="Phone" v={p.phone} />
        <Row k="Email" v={p.email} />
        <Row k="Date of birth" v={p.date_of_birth ? fmtDate(p.date_of_birth) : null} />
        <Row k="Gender" v={p.gender} />
        <Row k="Height" v={p.height_cm ? p.height_cm + ' cm' : null} />
      </section>

      <section className="rounded-3xl border border-orange-500/40 bg-neutral-900 p-5">
        <h2 className="text-lg font-extrabold text-orange-400">Emergency and health (confidential)</h2>
        <p className="mb-2 text-xs text-neutral-500">For emergencies and safe training only. Do not share.</p>
        {priv ? (
          <>
            <Row k="Blood group" v={priv.blood_group} />
            <Row k="Emergency contact" v={priv.emergency_name} />
            <Row k="Emergency number" v={priv.emergency_phone} />
            <Row k="Medical conditions" v={priv.medical_conditions} />
            <Row k="Allergies" v={priv.allergies} />
            {priv.emergency_phone && (
              <a href={'tel:' + priv.emergency_phone.replace(/\s/g, '')} className="mt-3 inline-block text-lime-400 underline">
                Call emergency contact
              </a>
            )}
          </>
        ) : (
          <p className="text-sm text-neutral-400">The member has not added this information.</p>
        )}
      </section>

      <section className="rounded-3xl bg-neutral-900 p-5">
        <h2 className="mb-2 text-lg font-extrabold">Memberships</h2>
        {ms.length === 0 && <p className="text-sm text-neutral-400">None.</p>}
        {ms.map((m, i) => (
          <p key={i} className="py-1 text-sm">
            <span className="font-semibold">{m.plans?.name}</span>{' '}
            <span className="capitalize text-neutral-400">
              · {m.status.replace('_', ' ')}
              {m.end_date ? ' · until ' + m.end_date : ''}
            </span>
          </p>
        ))}
      </section>

      <section className="rounded-3xl bg-neutral-900 p-5">
        <h2 className="mb-2 text-lg font-extrabold">Attendance (last 60 days): {att.length} visits</h2>
        <div className="flex flex-wrap gap-2">
          {att.map((d) => (
            <span key={d} className="rounded-full bg-neutral-800 px-3 py-1 text-xs">{fmtDate(d)}</span>
          ))}
          {att.length === 0 && <p className="text-sm text-neutral-400">No check-ins.</p>}
        </div>
      </section>

      <section className="rounded-3xl bg-neutral-900 p-5">
        <h2 className="mb-2 text-lg font-extrabold">Workout history</h2>
        {sess.length === 0 && <p className="text-sm text-neutral-400">No workouts logged.</p>}
        {sess.map((s) => (
          <div key={s.id} className="py-1 text-sm">
            <span className="font-semibold">{s.workout_categories?.name ?? s.routines?.name ?? 'Custom workout'}</span>{' '}
            <span className="text-neutral-400">
              · {fmtDate(s.completed_at)} · {s.exercises_completed} exercises · {s.sets_completed} sets · {s.total_reps} reps · {Math.round(s.duration_seconds / 60)} min
            </span>
          </div>
        ))}
      </section>

      <section className="rounded-3xl bg-neutral-900 p-5">
        <h2 className="mb-2 text-lg font-extrabold">Weight progress</h2>
        <WeightChart points={weights} />
      </section>
    </main>
  )
}
