import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'

type Req = { status: string; requested_at: string; completed_at: string | null }

export default function MyData() {
  const { session, loading } = useAuth()
  const [req, setReq] = useState<Req | null>(null)
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null)
  const [busy, setBusy] = useState(false)

  async function loadReq() {
    if (!session) return
    const { data } = await supabase
      .from('deletion_requests')
      .select('status,requested_at,completed_at')
      .eq('user_id', session.user.id)
      .order('requested_at', { ascending: false })
      .limit(1)
    setReq((data?.[0] as Req) ?? null)
  }
  useEffect(() => {
    loadReq()
  }, [session])

  async function exportData() {
    if (!session) return
    setMsg(null)
    setBusy(true)
    const uid = session.user.id
    const [p, pr, ms, pay, att, ws, wl] = await Promise.all([
      supabase.from('profiles').select('full_name,phone,email,date_of_birth,gender,height_cm,consented_at,created_at').eq('id', uid).maybeSingle(),
      supabase.from('member_private').select('blood_group,emergency_name,emergency_phone,medical_conditions,allergies').eq('user_id', uid).maybeSingle(),
      supabase.from('memberships').select('status,start_date,end_date,requested_at,plans(name,price_inr)').eq('user_id', uid),
      supabase.from('payments').select('amount_inr,method,status,paid_on,txn_id').eq('user_id', uid),
      supabase.from('attendance').select('attended_on,checked_in_at').eq('user_id', uid),
      supabase.from('workout_sessions').select('completed_at,duration_seconds,exercises_completed,sets_completed,total_reps').eq('user_id', uid),
      supabase.from('weight_logs').select('logged_on,weight_kg').eq('user_id', uid)
    ])
    setBusy(false)
    const bad = [p, pr, ms, pay, att, ws, wl].find((x) => x.error)
    if (bad?.error) return setMsg({ t: bad.error.message, ok: false })
    const data = {
      exported_at: new Date().toISOString(),
      profile: p.data,
      emergency_and_health: pr.data,
      memberships: ms.data,
      payments: pay.data,
      attendance: att.data,
      workouts: ws.data,
      weight_entries: wl.data
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'my-gym-data.json'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    setMsg({ t: 'Your data file has been downloaded.', ok: true })
  }

  async function requestDeletion() {
    if (
      !window.confirm(
        'Ask the gym to erase your account? Your personal details, health information, photo, weight and workout history will be removed and you will no longer be able to log in. This cannot be undone.'
      )
    )
      return
    setBusy(true)
    const { error } = await supabase.rpc('request_data_deletion')
    setBusy(false)
    if (error) return setMsg({ t: error.message, ok: false })
    setMsg({ t: 'Your request has been sent to the gym.', ok: true })
    loadReq()
  }

  if (loading) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />

  const pending = req?.status === 'pending'

  return (
    <main className="mx-auto max-w-xl space-y-5 p-6 pb-16">
      <h1 className="text-3xl font-black">My data and privacy</h1>

      <section className="rounded-3xl bg-neutral-900 p-5">
        <h2 className="text-lg font-extrabold">Download my data</h2>
        <p className="mt-1 text-sm text-neutral-400">
          Get a file with your profile, health and emergency details, memberships, payments, attendance, workouts and weight entries.
        </p>
        <button disabled={busy} onClick={exportData} className="mt-3 rounded-full bg-lime-400 px-5 py-2 font-bold text-black disabled:opacity-50">
          Download my data
        </button>
      </section>

      <section className="rounded-3xl bg-neutral-900 p-5">
        <h2 className="text-lg font-extrabold">Correct my details</h2>
        <p className="mt-1 text-sm text-neutral-400">You can edit your details yourself at any time.</p>
        <Link to="/profile" className="mt-3 inline-block text-lime-400 underline">Open my profile</Link>
      </section>

      <section className="rounded-3xl bg-neutral-900 p-5">
        <h2 className="text-lg font-extrabold">Erase my account</h2>
        <p className="mt-1 text-sm text-neutral-400">
          The gym removes your personal details, health information, photo, weight and workout history, and disables your login. Payment and membership
          records are kept without your personal details, because the gym must keep accounting records. See the privacy policy for details.
        </p>
        {pending ? (
          <p className="mt-3 rounded-xl bg-neutral-800 p-3 text-sm">
            Your erasure request was sent on {new Date(req!.requested_at).toLocaleDateString('en-IN')}. The gym will complete it.
          </p>
        ) : (
          <button disabled={busy} onClick={requestDeletion} className="mt-3 rounded-full border border-red-500 px-5 py-2 font-bold text-red-300 disabled:opacity-50">
            Request erasure
          </button>
        )}
      </section>

      {msg && <p className={'rounded p-3 text-sm ' + (msg.ok ? 'bg-lime-400/15 text-lime-300' : 'bg-red-900/50')}>{msg.t}</p>}

      <p className="text-sm text-neutral-500">
        <Link to="/privacy" className="underline">Privacy policy</Link> · <Link to="/terms" className="underline">Terms</Link>
      </p>
    </main>
  )
}
