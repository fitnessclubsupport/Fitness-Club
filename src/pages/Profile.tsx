import { useEffect, useState, FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'
import WeightChart, { WeightPoint } from '../components/WeightChart'

const inp = 'w-full rounded-xl bg-neutral-900 p-3 outline-none focus:ring-2 focus:ring-lime-400'
const btn = 'rounded-full bg-lime-400 px-5 py-2 font-bold text-black disabled:opacity-50'
const BLOOD = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
const todayStr = () => new Date().toLocaleDateString('en-CA')
const nul = (s: string) => (s.trim() === '' ? null : s.trim())

type Basic = { full_name: string; phone: string; date_of_birth: string; gender: string; height_cm: string }
type Priv = { blood_group: string; emergency_name: string; emergency_phone: string; medical_conditions: string; allergies: string }
type WLog = WeightPoint & { id: string }

async function shrink(file: File, max: number): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * scale)
  c.height = Math.round(bmp.height * scale)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return new Promise((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error('Could not process the image'))), 'image/jpeg', 0.8)
  )
}

export default function Profile() {
  const { session, loading, refresh } = useAuth()
  const [ready, setReady] = useState(false)
  const [gymId, setGymId] = useState<string | null>(null)
  const [basic, setBasic] = useState<Basic>({ full_name: '', phone: '', date_of_birth: '', gender: '', height_cm: '' })
  const [priv, setPriv] = useState<Priv>({ blood_group: '', emergency_name: '', emergency_phone: '', medical_conditions: '', allergies: '' })
  const [photo, setPhoto] = useState<string | null>(null)
  const [logs, setLogs] = useState<WLog[]>([])
  const [wInput, setWInput] = useState('')
  const [wDate, setWDate] = useState(todayStr())
  const [msg, setMsg] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const say = (k: string, v: string) => setMsg((m) => ({ ...m, [k]: v }))
  const uid = session?.user.id

  async function loadWeights() {
    const w = await supabase
      .from('weight_logs')
      .select('id,logged_on,weight_kg')
      .order('logged_on', { ascending: true })
      .limit(500)
    if (w.error) return say('weight', w.error.message)
    setLogs(((w.data as WLog[]) || []).map((r) => ({ ...r, weight_kg: Number(r.weight_kg) })))
  }

  useEffect(() => {
    if (!uid) return
    ;(async () => {
      const p = await supabase
        .from('profiles')
        .select('gym_id,full_name,phone,date_of_birth,gender,height_cm,photo_path')
        .eq('id', uid)
        .single()
      if (p.data) {
        setGymId(p.data.gym_id)
        setBasic({
          full_name: p.data.full_name ?? '',
          phone: p.data.phone ?? '',
          date_of_birth: p.data.date_of_birth ?? '',
          gender: p.data.gender ?? '',
          height_cm: p.data.height_cm == null ? '' : String(p.data.height_cm)
        })
        if (p.data.photo_path) {
          const s = await supabase.storage.from('profile-photos').createSignedUrl(p.data.photo_path, 3600)
          if (s.data) setPhoto(s.data.signedUrl)
        }
      }
      const v = await supabase
        .from('member_private')
        .select('blood_group,emergency_name,emergency_phone,medical_conditions,allergies')
        .eq('user_id', uid)
        .maybeSingle()
      if (v.data)
        setPriv({
          blood_group: v.data.blood_group ?? '',
          emergency_name: v.data.emergency_name ?? '',
          emergency_phone: v.data.emergency_phone ?? '',
          medical_conditions: v.data.medical_conditions ?? '',
          allergies: v.data.allergies ?? ''
        })
      await loadWeights()
      setReady(true)
    })()
  }, [uid])

  if (loading || (session && !ready)) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />

  async function saveBasic(e: FormEvent) {
    e.preventDefault()
    say('basic', '')
    if (!basic.full_name.trim()) return say('basic', 'Please enter your name.')
    const h = basic.height_cm.trim()
    const hv = h === '' ? null : Number(h)
    if (hv !== null && !(hv >= 80 && hv <= 250)) return say('basic', 'Height must be between 80 and 250 cm.')
    if (basic.phone.trim() && !/^[0-9+\s-]{8,15}$/.test(basic.phone.trim())) return say('basic', 'Please enter a valid phone number.')
    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: basic.full_name.trim(),
        phone: nul(basic.phone),
        date_of_birth: basic.date_of_birth || null,
        gender: basic.gender || null,
        height_cm: hv
      })
      .eq('id', uid!)
    if (error) return say('basic', error.message)
    say('basic', 'Saved')
    refresh()
  }

  async function savePriv(e: FormEvent) {
    e.preventDefault()
    say('priv', '')
    if (priv.emergency_phone.trim() && !/^[0-9+\s-]{8,15}$/.test(priv.emergency_phone.trim()))
      return say('priv', 'Please enter a valid emergency phone number.')
    const { error } = await supabase.from('member_private').upsert(
      {
        user_id: uid,
        gym_id: gymId,
        blood_group: nul(priv.blood_group),
        emergency_name: nul(priv.emergency_name),
        emergency_phone: nul(priv.emergency_phone),
        medical_conditions: nul(priv.medical_conditions),
        allergies: nul(priv.allergies),
        updated_at: new Date().toISOString()
      },
      { onConflict: 'user_id' }
    )
    say('priv', error ? error.message : 'Saved')
  }

  async function addWeight(e: FormEvent) {
    e.preventDefault()
    say('weight', '')
    const w = Number(wInput)
    if (!(w >= 20 && w <= 400)) return say('weight', 'Enter a weight between 20 and 400 kg.')
    const { error } = await supabase.from('weight_logs').upsert(
      { gym_id: gymId, user_id: uid, weight_kg: Math.round(w * 10) / 10, logged_on: wDate },
      { onConflict: 'user_id,logged_on' }
    )
    if (error) return say('weight', error.message)
    setWInput('')
    await loadWeights()
  }

  async function delWeight(id: string) {
    if (!window.confirm('Delete this entry?')) return
    const { error } = await supabase.from('weight_logs').delete().eq('id', id)
    if (error) return say('weight', error.message)
    loadWeights()
  }

  async function uploadPhoto(file: File | null) {
    if (!file) return
    say('photo', '')
    if (!file.type.startsWith('image/')) return say('photo', 'Please choose an image.')
    setBusy(true)
    try {
      const blob = await shrink(file, 512)
      const path = `${uid}/avatar.jpg`
      const up = await supabase.storage.from('profile-photos').upload(path, blob, { contentType: 'image/jpeg', upsert: true })
      if (up.error) throw up.error
      const upd = await supabase.from('profiles').update({ photo_path: path }).eq('id', uid!)
      if (upd.error) throw upd.error
      const s = await supabase.storage.from('profile-photos').createSignedUrl(path, 3600)
      if (s.data) setPhoto(s.data.signedUrl)
      say('photo', 'Photo updated')
    } catch (ex) {
      say('photo', (ex as { message?: string }).message ?? 'Upload failed')
    }
    setBusy(false)
  }

  const current = logs.length ? logs[logs.length - 1] : null
  const heightM = basic.height_cm ? Number(basic.height_cm) / 100 : 0
  const bmi = current && heightM > 0 ? current.weight_kg / (heightM * heightM) : null
  const first = logs.length > 1 ? logs[0] : null

  return (
    <main className="mx-auto max-w-xl space-y-6 p-5 pb-20">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-black">My profile</h1>
        <Link to="/member" className="text-sm text-lime-400">Dashboard</Link>
      </div>

      <section className="flex items-center gap-4 rounded-3xl bg-neutral-900 p-5">
        {photo ? (
          <img src={photo} alt="Profile" className="h-20 w-20 rounded-full object-cover" />
        ) : (
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-neutral-800 text-3xl font-black text-lime-400">
            {basic.full_name.slice(0, 1).toUpperCase() || '?'}
          </div>
        )}
        <div>
          <label className="cursor-pointer text-sm font-bold text-lime-400 underline">
            {busy ? 'Uploading…' : 'Change photo'}
            <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={(e) => uploadPhoto(e.target.files?.[0] ?? null)} />
          </label>
          {msg.photo && <p className="text-xs text-neutral-400">{msg.photo}</p>}
        </div>
      </section>

      <form onSubmit={saveBasic} className="space-y-3 rounded-3xl bg-neutral-900 p-5">
        <h2 className="text-xl font-extrabold">Personal details</h2>
        <input className={inp} placeholder="Full name" value={basic.full_name} onChange={(e) => setBasic({ ...basic, full_name: e.target.value })} />
        <input className={inp} placeholder="Mobile number" inputMode="tel" value={basic.phone} onChange={(e) => setBasic({ ...basic, phone: e.target.value })} />
        <label className="block text-sm text-neutral-400">
          Date of birth
          <input className={inp + ' mt-1'} type="date" value={basic.date_of_birth} onChange={(e) => setBasic({ ...basic, date_of_birth: e.target.value })} />
        </label>
        <select className={inp} value={basic.gender} onChange={(e) => setBasic({ ...basic, gender: e.target.value })}>
          <option value="">Gender</option>
          <option>Male</option>
          <option>Female</option>
          <option>Other</option>
          <option>Prefer not to say</option>
        </select>
        <input className={inp} placeholder="Height (cm)" inputMode="decimal" value={basic.height_cm} onChange={(e) => setBasic({ ...basic, height_cm: e.target.value })} />
        <div className="flex items-center gap-3">
          <button className={btn}>Save</button>
          {msg.basic && <span className="text-sm text-neutral-300">{msg.basic}</span>}
        </div>
      </form>

      <section className="space-y-3 rounded-3xl bg-neutral-900 p-5">
        <h2 className="text-xl font-extrabold">Weight progress</h2>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-neutral-800 p-3">
            <p className="text-xl font-black text-lime-400">{current ? current.weight_kg : '–'}</p>
            <p className="text-xs text-neutral-400">Current kg</p>
          </div>
          <div className="rounded-xl bg-neutral-800 p-3">
            <p className="text-xl font-black text-lime-400">
              {current && first ? (current.weight_kg - first.weight_kg > 0 ? '+' : '') + (current.weight_kg - first.weight_kg).toFixed(1) : '–'}
            </p>
            <p className="text-xs text-neutral-400">Change kg</p>
          </div>
          <div className="rounded-xl bg-neutral-800 p-3">
            <p className="text-xl font-black text-lime-400">{bmi ? bmi.toFixed(1) : '–'}</p>
            <p className="text-xs text-neutral-400">BMI</p>
          </div>
        </div>
        {bmi && <p className="text-xs text-neutral-500">BMI is only a rough guide and does not reflect muscle mass.</p>}
        <WeightChart points={logs} />
        <form onSubmit={addWeight} className="flex flex-wrap gap-2">
          <input className={inp + ' !w-28'} placeholder="kg" inputMode="decimal" value={wInput} onChange={(e) => setWInput(e.target.value)} />
          <input className={inp + ' !w-40'} type="date" max={todayStr()} value={wDate} onChange={(e) => setWDate(e.target.value)} />
          <button className={btn}>Add</button>
        </form>
        {msg.weight && <p className="text-sm text-red-300">{msg.weight}</p>}
        <div className="space-y-1">
          {[...logs].reverse().slice(0, 8).map((l) => (
            <div key={l.id} className="flex justify-between rounded-lg bg-neutral-800 px-3 py-2 text-sm">
              <span>{new Date(l.logged_on).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              <span>
                {l.weight_kg} kg{' '}
                <button onClick={() => delWeight(l.id)} className="ml-2 text-xs text-neutral-500 underline">delete</button>
              </span>
            </div>
          ))}
        </div>
      </section>

      <form onSubmit={savePriv} className="space-y-3 rounded-3xl bg-neutral-900 p-5">
        <h2 className="text-xl font-extrabold">Emergency and health information</h2>
        <p className="text-xs text-neutral-400">
          Optional. Only you and authorised gym staff can see this. It is never shown publicly.
        </p>
        <select className={inp} value={priv.blood_group} onChange={(e) => setPriv({ ...priv, blood_group: e.target.value })}>
          <option value="">Blood group</option>
          {BLOOD.map((b) => <option key={b}>{b}</option>)}
        </select>
        <input className={inp} placeholder="Emergency contact name" value={priv.emergency_name} onChange={(e) => setPriv({ ...priv, emergency_name: e.target.value })} />
        <input className={inp} placeholder="Emergency contact number" inputMode="tel" value={priv.emergency_phone} onChange={(e) => setPriv({ ...priv, emergency_phone: e.target.value })} />
        <textarea className={inp} rows={2} placeholder="Medical conditions (optional)" value={priv.medical_conditions} onChange={(e) => setPriv({ ...priv, medical_conditions: e.target.value })} />
        <textarea className={inp} rows={2} placeholder="Allergies (optional)" value={priv.allergies} onChange={(e) => setPriv({ ...priv, allergies: e.target.value })} />
        <div className="flex items-center gap-3">
          <button className={btn}>Save</button>
          {msg.priv && <span className="text-sm text-neutral-300">{msg.priv}</span>}
        </div>
      </form>
    </main>
  )
}
