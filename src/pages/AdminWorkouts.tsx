import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'

type Cat = { id: string; gym_id: string; slug: string; name: string }
type Ex = {
  id: string
  gym_id: string
  category_id: string
  position: number
  name: string
  target_muscles: string | null
  starting_position: string | null
  technique: string | null
  steps: string[]
  sets: number
  reps: string
  rest_seconds: number
  safety_tips: string | null
  beginner_alternative: string | null
  image_url: string | null
  active: boolean
}

const BUCKET = 'exercise-images'
const inp = 'w-full rounded-lg bg-neutral-800 p-2 text-sm outline-none focus:ring-2 focus:ring-lime-400'
const btn = 'rounded-full px-4 py-1.5 text-sm font-bold disabled:opacity-50'
const nul = (s: string) => (s.trim() === '' ? null : s.trim())

async function prepare(file: File): Promise<{ body: Blob; type: string; ext: string }> {
  if (file.type === 'image/gif') {
    if (file.size > 3 * 1024 * 1024) throw new Error('Animated GIFs must be under 3 MB.')
    return { body: file, type: 'image/gif', ext: 'gif' }
  }
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.')
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, 900 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * scale)
  c.height = Math.round(bmp.height * scale)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  const body: Blob = await new Promise((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error('Could not process the image'))), 'image/jpeg', 0.75)
  )
  return { body, type: 'image/jpeg', ext: 'jpg' }
}

function pathFromUrl(url: string | null) {
  if (!url) return null
  const marker = '/' + BUCKET + '/'
  const i = url.indexOf(marker)
  return i < 0 ? null : decodeURIComponent(url.slice(i + marker.length).split('?')[0])
}

function Editor({
  ex,
  first,
  last,
  onChanged,
  onMove
}: {
  ex: Ex
  first: boolean
  last: boolean
  onChanged: () => void
  onMove: (dir: -1 | 1) => void
}) {
  const [f, setF] = useState({
    name: ex.name,
    target_muscles: ex.target_muscles ?? '',
    starting_position: ex.starting_position ?? '',
    technique: ex.technique ?? '',
    steps: ex.steps.join('\n'),
    sets: String(ex.sets),
    reps: ex.reps,
    rest_seconds: String(ex.rest_seconds),
    safety_tips: ex.safety_tips ?? '',
    beginner_alternative: ex.beginner_alternative ?? '',
    active: ex.active
  })
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  async function save() {
    const sets = Number(f.sets)
    const rest = Number(f.rest_seconds)
    if (!f.name.trim()) return setMsg('Name is required.')
    if (!Number.isInteger(sets) || sets < 1 || sets > 20) return setMsg('Sets must be 1 to 20.')
    if (!Number.isInteger(rest) || rest < 0 || rest > 600) return setMsg('Rest must be 0 to 600 seconds.')
    if (!f.reps.trim()) return setMsg('Reps are required (for example 10-12).')
    setBusy(true)
    const { error } = await supabase
      .from('exercises')
      .update({
        name: f.name.trim(),
        target_muscles: nul(f.target_muscles),
        starting_position: nul(f.starting_position),
        technique: nul(f.technique),
        steps: f.steps.split('\n').map((s) => s.trim()).filter(Boolean),
        sets,
        reps: f.reps.trim(),
        rest_seconds: rest,
        safety_tips: nul(f.safety_tips),
        beginner_alternative: nul(f.beginner_alternative),
        active: f.active
      })
      .eq('id', ex.id)
    setBusy(false)
    if (error) return setMsg(error.message)
    setMsg('Saved')
    onChanged()
  }

  async function upload(file: File | null) {
    if (!file) return
    setMsg(null)
    setBusy(true)
    try {
      const { body, type, ext } = await prepare(file)
      const path = `${ex.gym_id}/${ex.id}-${Date.now()}.${ext}`
      const up = await supabase.storage.from(BUCKET).upload(path, body, { contentType: type })
      if (up.error) throw up.error
      const url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
      const upd = await supabase.from('exercises').update({ image_url: url }).eq('id', ex.id)
      if (upd.error) throw upd.error
      const old = pathFromUrl(ex.image_url)
      if (old) await supabase.storage.from(BUCKET).remove([old])
      setMsg('Image updated')
      onChanged()
    } catch (e) {
      setMsg((e as { message?: string }).message ?? 'Upload failed')
    }
    setBusy(false)
  }

  async function removeImage() {
    if (!window.confirm('Remove this image?')) return
    setBusy(true)
    const upd = await supabase.from('exercises').update({ image_url: null }).eq('id', ex.id)
    if (upd.error) {
      setBusy(false)
      return setMsg(upd.error.message)
    }
    const old = pathFromUrl(ex.image_url)
    if (old) await supabase.storage.from(BUCKET).remove([old])
    setBusy(false)
    onChanged()
  }

  async function del() {
    if (!window.confirm('Delete "' + ex.name + '" permanently?')) return
    setBusy(true)
    const { error } = await supabase.from('exercises').delete().eq('id', ex.id)
    if (error) {
      setBusy(false)
      return setMsg(error.message)
    }
    const old = pathFromUrl(ex.image_url)
    if (old) await supabase.storage.from(BUCKET).remove([old])
    onChanged()
  }

  const label = 'block text-xs text-neutral-400'
  return (
    <div className="mt-3 space-y-3 border-t border-neutral-800 pt-3">
      <div>
        {ex.image_url ? (
          <img src={ex.image_url} alt={ex.name} className="max-h-60 rounded-lg" />
        ) : (
          <p className="rounded-lg bg-neutral-800 p-3 text-xs text-neutral-500">No demonstration image yet.</p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
          <label className="cursor-pointer font-bold text-lime-400 underline">
            {ex.image_url ? 'Replace image' : 'Upload image'}
            <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={(e) => upload(e.target.files?.[0] ?? null)} />
          </label>
          {ex.image_url && (
            <button disabled={busy} onClick={removeImage} className="text-neutral-400 underline">Remove</button>
          )}
        </div>
        <p className="mt-1 text-xs text-neutral-500">
          Photos are resized to save space. Animated GIFs up to 3 MB are kept as they are. Only upload pictures you took
          yourself or have permission to use.
        </p>
      </div>

      <label className={label}>Name<input className={inp} value={f.name} onChange={set('name')} /></label>
      <label className={label}>Target muscles<input className={inp} value={f.target_muscles} onChange={set('target_muscles')} /></label>
      <label className={label}>Starting position<textarea rows={2} className={inp} value={f.starting_position} onChange={set('starting_position')} /></label>
      <label className={label}>Technique<textarea rows={3} className={inp} value={f.technique} onChange={set('technique')} /></label>
      <label className={label}>Steps (one per line)<textarea rows={5} className={inp} value={f.steps} onChange={set('steps')} /></label>
      <div className="grid grid-cols-3 gap-2">
        <label className={label}>Sets<input inputMode="numeric" className={inp} value={f.sets} onChange={set('sets')} /></label>
        <label className={label}>Reps<input className={inp} value={f.reps} onChange={set('reps')} /></label>
        <label className={label}>Rest (sec)<input inputMode="numeric" className={inp} value={f.rest_seconds} onChange={set('rest_seconds')} /></label>
      </div>
      <label className={label}>Safety tips<textarea rows={2} className={inp} value={f.safety_tips} onChange={set('safety_tips')} /></label>
      <label className={label}>Beginner alternative<textarea rows={2} className={inp} value={f.beginner_alternative} onChange={set('beginner_alternative')} /></label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />
        Visible to members
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <button disabled={busy} onClick={save} className={btn + ' bg-lime-400 text-black'}>Save</button>
        <button disabled={busy || first} onClick={() => onMove(-1)} className={btn + ' border border-neutral-600'}>↑ Up</button>
        <button disabled={busy || last} onClick={() => onMove(1)} className={btn + ' border border-neutral-600'}>↓ Down</button>
        <button disabled={busy} onClick={del} className={btn + ' border border-red-500 text-red-400'}>Delete</button>
      </div>
      {msg && <p className="text-sm text-neutral-300">{msg}</p>}
    </div>
  )
}

export default function AdminWorkouts() {
  const { session, profile, loading } = useAuth()
  const [cats, setCats] = useState<Cat[]>([])
  const [catId, setCatId] = useState('')
  const [exs, setExs] = useState<Ex[]>([])
  const [open, setOpen] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const isAdmin = profile?.role === 'admin' && profile.status === 'active'

  useEffect(() => {
    if (!isAdmin) return
    supabase
      .from('workout_categories')
      .select('id,gym_id,slug,name')
      .order('sort_order')
      .then(({ data, error }) => {
        if (error) return setErr(error.message)
        const c = (data as Cat[]) || []
        setCats(c)
        if (c.length) setCatId(c[0].id)
      })
  }, [isAdmin])

  async function loadExs(id = catId) {
    if (!id) return
    const { data, error } = await supabase.from('exercises').select('*').eq('category_id', id).order('position')
    if (error) return setErr(error.message)
    setErr(null)
    setExs((data as Ex[]) || [])
  }
  useEffect(() => {
    setOpen(null)
    loadExs()
  }, [catId])

  async function move(i: number, dir: -1 | 1) {
    const j = i + dir
    if (j < 0 || j >= exs.length) return
    const order = [...exs]
    ;[order[i], order[j]] = [order[j], order[i]]
    const updates = order
      .map((e, idx) => ({ id: e.id, position: idx + 1, old: e.position }))
      .filter((u) => u.position !== u.old)
    const results = await Promise.all(updates.map((u) => supabase.from('exercises').update({ position: u.position }).eq('id', u.id)))
    const bad = results.find((r) => r.error)
    if (bad?.error) setErr(bad.error.message)
    loadExs()
  }

  async function add() {
    const cat = cats.find((c) => c.id === catId)
    if (!cat) return
    const pos = exs.length ? Math.max(...exs.map((e) => e.position)) + 1 : 1
    const { data, error } = await supabase
      .from('exercises')
      .insert({ gym_id: cat.gym_id, category_id: cat.id, position: pos, name: 'New exercise', active: false })
      .select('id')
      .single()
    if (error) return setErr(error.message)
    await loadExs()
    setOpen(data.id)
  }

  if (loading || (session && !profile)) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />
  if (!isAdmin) return <p className="p-6">This area is for gym administrators only.</p>

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4 pb-16">
      <Link to="/admin" className="text-sm text-lime-400">← Admin</Link>
      <h1 className="text-2xl font-black">Workouts</h1>
      <p className="text-xs text-neutral-500">
        Check every exercise with your trainers before members rely on it. General fitness information, not medical advice.
      </p>

      <select className={inp} value={catId} onChange={(e) => setCatId(e.target.value)}>
        {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>

      {err && <p className="rounded bg-red-900/50 p-3 text-sm">{err}</p>}

      <div className="space-y-3">
        {exs.map((e, i) => (
          <div key={e.id} className="rounded-2xl bg-neutral-900 p-4">
            <button onClick={() => setOpen(open === e.id ? null : e.id)} className="flex w-full items-center gap-3 text-left">
              {e.image_url ? (
                <img src={e.image_url} alt="" className="h-12 w-12 rounded-lg object-cover" />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-neutral-800 text-xs text-neutral-500">No img</div>
              )}
              <div className="flex-1">
                <p className="font-bold">{i + 1}. {e.name}</p>
                <p className="text-xs text-neutral-400">
                  {e.sets} sets · {e.reps} reps · {e.active ? 'visible' : 'hidden'}
                </p>
              </div>
              <span className="text-neutral-500">{open === e.id ? '▲' : '▼'}</span>
            </button>
            {open === e.id && (
              <Editor
                key={e.id + e.image_url}
                ex={e}
                first={i === 0}
                last={i === exs.length - 1}
                onChanged={() => loadExs()}
                onMove={(d) => move(i, d)}
              />
            )}
          </div>
        ))}
        {exs.length === 0 && <p className="text-sm text-neutral-400">No exercises in this category yet.</p>}
      </div>

      <button onClick={add} className={btn + ' border border-neutral-600'}>+ Add exercise</button>
    </main>
  )
}
