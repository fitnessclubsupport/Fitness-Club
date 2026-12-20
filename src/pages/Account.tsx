import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'

type Membership = {
  status: string
  start_date: string | null
  end_date: string | null
  plans: { name: string } | null
}

export default function Account() {
  const { session, profile, loading } = useAuth()
  const [ms, setMs] = useState<Membership | null>(null)

  useEffect(() => {
    if (!session) return
    supabase
      .from('memberships')
      .select('status,start_date,end_date,plans(name)')
      .eq('user_id', session.user.id)
      .order('requested_at', { ascending: false })
      .limit(1)
      .then(({ data }) => setMs((data?.[0] as unknown as Membership) ?? null))
  }, [session])

  if (loading) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />

  const status = profile?.status
  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-3xl font-black">Hi{profile?.full_name ? ', ' + profile.full_name : ''}</h1>

      <div className="mt-6 rounded-2xl bg-neutral-900 p-5">
        <p className="text-sm text-neutral-400">Account status</p>
        <p className="text-xl font-bold capitalize text-lime-400">{status ?? 'unknown'}</p>
        {status === 'pending' && (
          <p className="mt-2 text-sm text-neutral-300">
            Your request has been received. The gym will activate your membership after confirming payment.
          </p>
        )}
        {status === 'suspended' && <p className="mt-2 text-sm text-neutral-300">Please contact the gym.</p>}
        {status === 'rejected' && <p className="mt-2 text-sm text-neutral-300">Your request was not approved. Please contact the gym.</p>}
      </div>

      {ms && (
        <div className="mt-4 rounded-2xl bg-neutral-900 p-5">
          <p className="text-sm text-neutral-400">Membership request</p>
          <p className="font-bold">{ms.plans?.name}</p>
          <p className="text-sm capitalize text-neutral-300">{ms.status}</p>
          {ms.end_date && <p className="text-sm text-neutral-300">Valid until {ms.end_date}</p>}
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
