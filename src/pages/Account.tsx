import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'

type Membership = {
  status: string
  start_date: string | null
  end_date: string | null
  plans: { name: string; price_inr: number } | null
}

export default function Account() {
  const { session, profile, loading } = useAuth()
  const [ms, setMs] = useState<Membership | null>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!session) return
    supabase
      .from('memberships')
      .select('status,start_date,end_date,plans(name,price_inr)')
      .eq('user_id', session.user.id)
      .order('requested_at', { ascending: false })
      .limit(1)
      .then(({ data }) => {
        setMs((data?.[0] as unknown as Membership) ?? null)
        setDone(true)
      })
  }, [session])

  if (loading || (session && !done)) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />

  const blocked = profile?.status === 'suspended' || profile?.status === 'rejected'
  const unlocked = !blocked && (ms?.status === 'payment_submitted' || ms?.status === 'active')

  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-3xl font-black">Hi{profile?.full_name ? ', ' + profile.full_name : ''}</h1>

      {blocked && (
        <p className="mt-6 rounded-2xl bg-red-900/50 p-5">Your account is not active. Please contact the gym.</p>
      )}

      {!blocked && !ms && (
        <p className="mt-6 rounded-2xl bg-neutral-900 p-5">No membership request found. Please contact the gym.</p>
      )}

      {!blocked && ms?.status === 'pending' && (
        <div className="mt-6 rounded-2xl bg-neutral-900 p-5">
          <p className="font-bold">{ms.plans?.name}: payment needed</p>
          <p className="mt-1 text-sm text-neutral-300">
            Complete your payment and submit the transaction ID and screenshot to unlock your member area.
          </p>
          <Link to="/pay" className="mt-4 inline-block rounded-full bg-lime-400 px-5 py-2 font-bold text-black">
            Pay now
          </Link>
        </div>
      )}

      {unlocked && ms && (
        <div className="mt-6 rounded-2xl bg-neutral-900 p-5">
          <p className="text-sm text-neutral-400">Member access</p>
          <p className="text-xl font-bold text-lime-400">Unlocked</p>
          <p className="mt-2 font-semibold">{ms.plans?.name}</p>
          {ms.status === 'payment_submitted' ? (
            <p className="mt-1 text-sm text-neutral-300">
              Payment submitted. The gym will verify it. Gym entry check-in opens once it is verified.
            </p>
          ) : (
            ms.end_date && <p className="mt-1 text-sm text-neutral-300">Verified. Valid until {ms.end_date}.</p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <Link to="/member" className="rounded-full bg-lime-400 px-5 py-2 font-bold text-black">
              Open my dashboard
            </Link>
            <Link to="/profile" className="rounded-full border border-neutral-600 px-5 py-2 font-bold">
              My profile
            </Link>
          </div>
        </div>
      )}

      <button
        onClick={() => supabase.auth.signOut()}
        className="mt-8 rounded-full border border-neutral-700 px-5 py-2 text-sm"
      >
        Log out
      </button>
    </main>
  )
}
