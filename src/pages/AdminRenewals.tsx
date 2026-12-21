import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'

type Item = { user_id: string; name: string; phone: string | null; plan: string; end_date: string; days: number }

const todayStr = () => new Date().toLocaleDateString('en-CA')
const dayDiff = (a: string, b: string) => Math.round((new Date(a).getTime() - new Date(b).getTime()) / 864e5)

function wa(i: Item, expired: boolean) {
  if (!i.phone) return null
  let d = i.phone.replace(/\D/g, '')
  if (d.length === 10) d = '91' + d
  const text = expired
    ? `Hi ${i.name}, this is Fitness Club Wilson Garden. Your ${i.plan} membership ended on ${i.end_date}. We would love to see you back. You can renew anytime in the app.`
    : `Hi ${i.name}, this is Fitness Club Wilson Garden. Your ${i.plan} membership ends on ${i.end_date}. Renew in the app to keep your routine going.`
  return 'https://wa.me/' + d + '?text=' + encodeURIComponent(text)
}

export default function AdminRenewals() {
  const { session, profile, loading } = useAuth()
  const [soon, setSoon] = useState<Item[]>([])
  const [gone, setGone] = useState<Item[]>([])
  const [err, setErr] = useState<string | null>(null)
  const isAdmin = profile?.role === 'admin' && profile.status === 'active'

  useEffect(() => {
    if (!isAdmin) return
    ;(async () => {
      const today = todayStr()
      const since = new Date(Date.now() - 60 * 864e5).toLocaleDateString('en-CA')
      const m = await supabase
        .from('memberships')
        .select('user_id,end_date,plans(name)')
        .eq('status', 'active')
        .gte('end_date', since)
        .order('end_date', { ascending: false })
        .limit(2000)
      if (m.error) return setErr(m.error.message)
      // keep each member's LATEST end date only
      const latest = new Map<string, { end_date: string; plan: string }>()
      for (const r of (m.data as unknown as { user_id: string; end_date: string; plans: { name: string } | null }[]) || [])
        if (!latest.has(r.user_id)) latest.set(r.user_id, { end_date: r.end_date, plan: r.plans?.name ?? 'membership' })

      const ids = Array.from(latest.keys())
      if (ids.length === 0) return
      const p = await supabase.from('profiles').select('id,full_name,phone,status').in('id', ids)
      if (p.error) return setErr(p.error.message)
      const info = new Map((p.data ?? []).map((x: { id: string; full_name: string | null; phone: string | null; status: string }) => [x.id, x]))

      // exclude members who already have a pending renewal payment
      const pend = await supabase.from('memberships').select('user_id').in('status', ['pending', 'payment_submitted']).in('user_id', ids)
      const pending = new Set((pend.data ?? []).map((x: { user_id: string }) => x.user_id))

      const items: Item[] = ids
        .filter((id) => info.get(id)?.status !== 'suspended' && !pending.has(id))
        .map((id) => {
          const l = latest.get(id)!
          return {
            user_id: id,
            name: info.get(id)?.full_name ?? 'there',
            phone: info.get(id)?.phone ?? null,
            plan: l.plan,
            end_date: l.end_date,
            days: dayDiff(l.end_date, today)
          }
        })
      setSoon(items.filter((i) => i.days >= 0 && i.days <= 14).sort((a, b) => a.days - b.days))
      setGone(items.filter((i) => i.days < 0).sort((a, b) => b.days - a.days))
    })()
  }, [isAdmin])

  if (loading || (session && !profile)) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />
  if (!isAdmin) return <p className="p-6">This area is for gym administrators only.</p>

  const card = (i: Item, expired: boolean) => {
    const link = wa(i, expired)
    return (
      <div key={i.user_id} className="rounded-xl bg-neutral-900 p-3 text-sm">
        <div className="flex justify-between">
          <Link to={'/admin/member/' + i.user_id} className="font-bold underline">{i.name}</Link>
          <span className={expired ? 'text-orange-400' : 'text-lime-400'}>
            {expired ? `ended ${Math.abs(i.days)}d ago` : i.days === 0 ? 'ends today' : `${i.days}d left`}
          </span>
        </div>
        <p className="text-neutral-400">{i.plan} · {i.end_date}</p>
        {link && <a href={link} target="_blank" rel="noreferrer" className="mt-2 inline-block text-lime-400 underline">Send WhatsApp reminder</a>}
      </div>
    )
  }

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4 pb-16">
      <Link to="/admin" className="text-sm text-lime-400">← Admin</Link>
      <h1 className="text-2xl font-black">Renewals</h1>
      <p className="text-xs text-neutral-500">
        The WhatsApp button opens a ready message that you send yourself. Nothing is sent automatically. Only message members who are happy to hear from the gym.
      </p>
      {err && <p className="rounded bg-red-900/50 p-3 text-sm">{err}</p>}

      <h2 className="pt-2 text-lg font-extrabold">Ending in the next 14 days ({soon.length})</h2>
      <div className="space-y-2">
        {soon.map((i) => card(i, false))}
        {soon.length === 0 && <p className="text-sm text-neutral-400">No one.</p>}
      </div>

      <h2 className="pt-4 text-lg font-extrabold">Ended in the last 60 days ({gone.length})</h2>
      <div className="space-y-2">
        {gone.map((i) => card(i, true))}
        {gone.length === 0 && <p className="text-sm text-neutral-400">No one.</p>}
      </div>
      <p className="text-xs text-neutral-500">Members who already have a renewal payment pending or are suspended are left out.</p>
    </main>
  )
}
