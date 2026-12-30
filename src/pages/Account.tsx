import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'

type Ms = {
  status: string
  start_date: string | null
  end_date: string | null
  plans: { name: string; price_inr: number } | null
}

const todayStr = () => new Date().toLocaleDateString('en-CA')
const dayDiff = (a: string, b: string) => Math.round((new Date(a).getTime() - new Date(b).getTime()) / 864e5)

export default function Account() {
  const { session, profile, loading } = useAuth()
  const [list, setList] = useState<Ms[]>([])
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!session) return
    supabase
      .from('memberships')
      .select('status,start_date,end_date,plans(name,price_inr)')
      .eq('user_id', session.user.id)
      .order('requested_at', { ascending: false })
      .limit(10)
      .then(({ data }) => {
        setList((data as unknown as Ms[]) || [])
        setDone(true)
      })
  }, [session])

  if (loading || (session && !done)) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />

  const today = todayStr()
  const blocked = profile?.status === 'suspended' || profile?.status === 'rejected'
  const cur = list
    .filter((m) => m.status === 'active' && m.end_date && m.end_date >= today)
    .sort((a, b) => (b.end_date! > a.end_date! ? 1 : -1))[0]
  const submitted = list.find((m) => m.status === 'payment_submitted')
  const pending = list.find((m) => m.status === 'pending')
  const lastEnded = list
    .filter((m) => m.status === 'active' && m.end_date && m.end_date < today)
    .sort((a, b) => (b.end_date! > a.end_date! ? 1 : -1))[0]
  const unlocked = !blocked && !!(cur || submitted)
  const daysLeft = cur?.end_date ? dayDiff(cur.end_date, today) : null

  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-3xl font-black">Hi{profile?.full_name ? ', ' + profile.full_name : ''}</h1>

      {blocked && <p className="mt-6 rounded-2xl bg-red-900/50 p-5">Your account is not active. Please contact the gym.</p>}

      {!blocked && unlocked && (
        <div className="mt-6 rounded-2xl bg-neutral-900 p-5">
          <p className="text-sm text-neutral-400">Member access</p>
          <p className="text-xl font-bold text-lime-400">Unlocked</p>
          {cur ? (
            <>
              <p className="mt-2 font-semibold">{cur.plans?.name}</p>
              <p className="mt-1 text-sm text-neutral-300">Verified. Valid until {cur.end_date}.</p>
              {daysLeft !== null && daysLeft <= 14 && !pending && !submitted && (
                <p className="mt-2 text-sm text-orange-400">
                  {daysLeft === 0 ? 'Your membership ends today.' : `Your membership ends in ${daysLeft} days.`}
                </p>
              )}
            </>
          ) : (
            <p className="mt-2 text-sm text-neutral-300">
              Payment submitted for {submitted?.plans?.name}. The gym will verify it. Gym entry check-in opens once it is verified.
            </p>
          )}
          {cur && submitted && (
            <p className="mt-2 text-sm text-neutral-300">Renewal payment submitted. The gym will verify it.</p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <Link to="/member" className="rounded-full bg-lime-400 px-5 py-2 font-bold text-black">Open my dashboard</Link>
            <Link to="/profile" className="rounded-full border border-neutral-600 px-5 py-2 font-bold">My profile</Link>
          </div>
        </div>
      )}

      {!blocked && pending && (
        <div className="mt-4 rounded-2xl bg-neutral-900 p-5">
          <p className="font-bold">{pending.plans?.name}: payment needed</p>
          <p className="mt-1 text-sm text-neutral-300">
            Complete your payment and submit the transaction ID and screenshot.
            {cur ? ' Your renewal starts the day after your current membership ends.' : ''}
          </p>
          <div className="mt-4 flex gap-3">
            <Link to="/pay" className="rounded-full bg-lime-400 px-5 py-2 font-bold text-black">Pay now</Link>
            <Link to="/renew" className="rounded-full border border-neutral-600 px-5 py-2 font-bold">Change plan</Link>
          </div>
        </div>
      )}

      {!blocked && !pending && !submitted && !cur && (
        <div className="mt-6 rounded-2xl bg-neutral-900 p-5">
          <p className="font-bold">{lastEnded ? 'Your membership has ended' : 'No active membership'}</p>
          {lastEnded && <p className="mt-1 text-sm text-neutral-300">It ended on {lastEnded.end_date}.</p>}
          <Link to="/renew" className="mt-4 inline-block rounded-full bg-lime-400 px-5 py-2 font-bold text-black">
            {lastEnded ? 'Renew membership' : 'Choose a plan'}
          </Link>
        </div>
      )}

      {!blocked && cur && daysLeft !== null && daysLeft <= 14 && !pending && !submitted && (
        <Link to="/renew" className="mt-4 inline-block rounded-full border border-lime-400 px-5 py-2 font-bold text-lime-400">
          Renew early
        </Link>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <button onClick={() => supabase.auth.signOut()} className="rounded-full border border-neutral-700 px-5 py-2 text-sm">
          Log out
        </button>
        <Link to="/reset-password" className="text-sm text-lime-400 underline">Change password</Link>
        <Link to="/my-data" className="text-sm text-lime-400 underline">My data and privacy</Link>
      </div>
    </main>
  )
}
