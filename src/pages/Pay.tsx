import { useEffect, useState, FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'

type Ms = { id: string; status: string; plans: { name: string; price_inr: number } | null }

const input = 'w-full rounded-xl bg-neutral-900 p-3 outline-none focus:ring-2 focus:ring-lime-400'

// Shrink screenshots so they stay small in free storage
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * scale)
  c.height = Math.round(bmp.height * scale)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return new Promise((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error('Could not process the image'))), 'image/jpeg', 0.7)
  )
}

export default function Pay() {
  const nav = useNavigate()
  const { session, loading } = useAuth()
  const [ms, setMs] = useState<Ms | null>(null)
  const [upi, setUpi] = useState<string | null>(null)
  const [gymName, setGymName] = useState('Fitness Club Wilson Garden')
  const [ready, setReady] = useState(false)
  const [txn, setTxn] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!session) return
    ;(async () => {
      const m = await supabase
        .from('memberships')
        .select('id,status,plans(name,price_inr)')
        .eq('user_id', session.user.id)
        .eq('status', 'pending')
        .order('requested_at', { ascending: false })
        .limit(1)
      setMs((m.data?.[0] as unknown as Ms) ?? null)
      const s = await supabase.from('gym_settings').select('upi_id').limit(1).single()
      setUpi(s.data?.upi_id ?? null)
      const g = await supabase.from('gyms').select('name').limit(1).single()
      if (g.data) setGymName(g.data.name)
      setReady(true)
    })()
  }, [session])

  if (loading) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />
  if (!ready) return <p className="p-6">Loading…</p>

  if (!ms || !ms.plans)
    return (
      <main className="mx-auto max-w-xl p-6">
        <p className="rounded-xl bg-neutral-900 p-4">There is no membership waiting for payment.</p>
        <Link to="/account" className="mt-4 inline-block text-lime-400">Back to my account</Link>
      </main>
    )

  const price = ms.plans.price_inr
  const upiLink = upi
    ? `upi://pay?pa=${encodeURIComponent(upi)}&pn=${encodeURIComponent(gymName)}&am=${price}&cu=INR&tn=${encodeURIComponent('Membership ' + ms.plans.name)}`
    : null

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    const t = txn.trim().toUpperCase()
    if (!/^[A-Z0-9]{8,30}$/.test(t)) return setErr('Enter a valid transaction ID (8 to 30 letters or numbers).')
    if (!file) return setErr('Please attach your payment screenshot.')
    if (!file.type.startsWith('image/')) return setErr('The screenshot must be an image.')
    setBusy(true)
    let path = ''
    try {
      const blob = await shrink(file)
      path = `${session!.user.id}/${ms!.id}-${Date.now()}.jpg`
      const up = await supabase.storage.from('payment-proofs').upload(path, blob, { contentType: 'image/jpeg' })
      if (up.error) throw up.error
      const { error } = await supabase.rpc('submit_payment', {
        p_membership: ms!.id,
        p_txn: t,
        p_proof: path
      })
      if (error) {
        await supabase.storage.from('payment-proofs').remove([path])
        throw error
      }
      nav('/account')
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : (ex as { message?: string }).message || 'Something went wrong')
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-3xl font-black">Pay for your membership</h1>

      <div className="mt-6 rounded-2xl bg-neutral-900 p-5">
        <p className="text-sm text-neutral-400">{ms.plans.name}</p>
        <p className="text-4xl font-black text-lime-400">₹{price.toLocaleString('en-IN')}</p>
        <p className="mt-1 text-xs text-neutral-500">Amount is fixed by the plan.</p>
      </div>

      {upi ? (
        <div className="mt-4 rounded-2xl bg-neutral-900 p-5">
          <p className="text-sm text-neutral-400">Pay by UPI to</p>
          <p className="break-all text-lg font-bold">{upi}</p>
          {upiLink && (
            <a href={upiLink} className="mt-3 inline-block rounded-full bg-lime-400 px-5 py-2 font-bold text-black">
              Open UPI app
            </a>
          )}
          <p className="mt-2 text-xs text-neutral-500">
            If the button does not open your UPI app, pay manually to the UPI ID above for exactly ₹{price.toLocaleString('en-IN')}.
          </p>
        </div>
      ) : (
        <p className="mt-4 rounded-xl bg-red-900/50 p-4 text-sm">
          The gym has not set up its UPI ID yet. Please contact the gym.
        </p>
      )}

      <form onSubmit={submit} className="mt-6 space-y-3">
        <p className="text-sm text-neutral-300">After paying, enter the transaction ID and attach the screenshot.</p>
        <input
          className={input}
          placeholder="UPI transaction ID / UTR"
          required
          value={txn}
          onChange={(e) => setTxn(e.target.value)}
        />
        <label className="block text-sm text-neutral-400">
          Payment screenshot
          <input
            className={input + ' mt-1'}
            type="file"
            accept="image/*"
            required
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>
        {err && <p className="rounded bg-red-900/50 p-3 text-sm">{err}</p>}
        <button disabled={busy || !upi} className="w-full rounded-full bg-lime-400 py-3 font-bold text-black disabled:opacity-50">
          {busy ? 'Submitting…' : 'I have paid'}
        </button>
        <p className="text-xs text-neutral-500">
          The gym verifies every payment. A false or reused transaction ID can lead to your account being suspended.
        </p>
      </form>
    </main>
  )
}
