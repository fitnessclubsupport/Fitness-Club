import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import QRCode from 'qrcode'
import { supabase } from '../supabase'
import { useAuth } from '../auth'

export default function Gate() {
  const { session, profile, loading } = useAuth()
  const [img, setImg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [left, setLeft] = useState(30)
  const isAdmin = (profile?.role === 'admin' || profile?.role === 'staff') && profile.status === 'active'

  useEffect(() => {
    if (!isAdmin) return
    let stop = false
    async function refresh() {
      const { data, error } = await supabase.rpc('issue_gate_token')
      if (stop) return
      if (error) return setErr(error.message)
      setErr(null)
      const url = `${location.origin}${import.meta.env.BASE_URL}#/checkin?t=${data}`
      const png = await QRCode.toDataURL(url, { width: 600, margin: 2 })
      if (stop) return
      setImg(png)
      setLeft(30)
    }
    refresh()
    const r = setInterval(refresh, 30000)
    const c = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000)
    return () => {
      stop = true
      clearInterval(r)
      clearInterval(c)
    }
  }, [isAdmin])

  // Try to keep the screen awake while the gate screen is open
  useEffect(() => {
    const locks: WakeLockSentinel[] = []
    const get = async () => {
      try {
        locks.push(await navigator.wakeLock.request('screen'))
      } catch {
        /* not supported */
      }
    }
    get()
    const onVis = () => {
      if (document.visibilityState === 'visible') get()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      locks.forEach((l) => l.release().catch(() => {}))
    }
  }, [])

  if (loading || (session && !profile)) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />
  if (!isAdmin) return <p className="p-6">This screen is for gym administrators only.</p>

  return (
    <main className="min-h-screen bg-white p-6 text-center text-black">
      <h1 className="text-2xl font-black">Scan to check in</h1>
      <p className="text-sm text-neutral-600">Fitness Club Wilson Garden</p>
      {err && <p className="mx-auto mt-4 max-w-sm rounded bg-red-100 p-3 text-sm text-red-700">{err}</p>}
      {img && <img src={img} alt="Check-in QR code" className="mx-auto mt-4 w-full max-w-sm" />}
      <p className="mt-2 text-xs text-neutral-500">Code refreshes in {left}s</p>
      <p className="mt-6 text-xs text-neutral-500">
        Keep this page open on a device at the entrance. Members must be logged in and have a verified membership.
      </p>
      <Link to={profile?.role === 'staff' ? '/staff' : '/admin'} className="mt-4 inline-block text-xs text-neutral-500 underline">Back</Link>
    </main>
  )
}
