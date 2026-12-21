import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'

type Routine = { id: string; gym_id: string; name: string; description: string | null }
type RE = {
  id: string
  position: number
  sets: number | null
  reps: string | null
  rest_seconds: number | null
  exercises: { name: string; sets: number; reps: string; rest_seconds: number } | null
}
type Assign = { id: string; user_id: string; profiles: { full_name: string | null; phone: string | null } | null }
type Person = { id: string; full_name: string | null; phone: string | null }
type ExOpt = { id: string; name: string; category_id: string }
type Cat = { id: string; name: string }

const inp = 'w-full rounded-lg bg-neutral-800 p-2 text-sm outline-none focus:ring-2 focus:ring-lime-400'
const btn = 'rounded-full px-4 py-1.5 text-sm font-bold disabled:opacity-50'

function Row({ re, first, last, onChanged, onMove }: {
  re: RE
  first: boolean
  last: boolean
  onChanged: () => void
  onMove: (d: -1 | 1) => void
}) {
  const [sets, setSets] = useState(re.sets == null ? '' : String(re.sets))
  const [reps, setReps] = useState(re.reps ?? '')
  const [rest, setRest] = useState(re.rest_seconds == null ? '' : String(re.rest_seconds))
  const [msg, setMsg] = useState<string | null>(null)

  async function save() {
    const s = sets === '' ? null : Number(sets)
    const r = rest === '' ? null : Number(rest)
    if ((s !== null && (!Number.isInteger(s) || s < 1 || s > 20)) || (r !== null && (!Number.isInteger(r) || r < 0 || r > 600)))
      return setMsg('Check sets (1 to 20) and rest (0 to 600).')
    const { error } = await supabase
      .from('routine_exercises')
      .update({ sets: s, reps: reps.trim() || null, rest_seconds: r })
      .eq('id', re.id)
    setMsg(error ? error.message : 'Saved')
  }
  async function remove() {
    const { error } = await supabase.from('routine_exercises').delete().eq('id', re.id)
    if (error) return setMsg(error.message)
    onChanged()
  }

  const d = re.exercises
  return (
    <div className="rounded-xl bg-neutral-800 p-3 text-sm">
      <p className="font-bold">{d?.name ?? 'Exercise'}</p>
      <p className="text-xs text-neutral-400">Library default: {d?.sets} sets · {d?.reps} reps · rest {d?.rest_seconds}s</p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <input className={inp} placeholder="Sets" inputMode="numeric" value={sets} onChange={(e) => setSets(e.target.value)} />
        <input className={inp} placeholder="Reps" value={reps} onChange={(e) => setReps(e.target.value)} />
        <input className={inp} placeholder="Rest s" inputMode="numeric" value={rest} onChange={(e) => setRest(e.target.value)} />
      </div>
      <p className="mt-1 text-xs text-neutral-500">Leave blank to use the library default.</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button onClick={save} className={btn + ' bg-lime-400 text-black'}>Save</button>
        <button disabled={first} onClick={() => onMove(-1)} className={btn + ' border border-neutral-600'}>↑</button>
        <button disabled={last} onClick={() => onMove(1)} className={btn + ' border border-neutral-600'}>↓</button>
        <button onClick={remove} className={btn + ' border border-red-500 text-red-400'}>Remove</button>
        {msg && <span className="text-xs text-neutral-300">{msg}</span>}
      </div>
    </div>
  )
}

function RoutineEditor({ routine, cats, exOpts, people, onChanged }: {
  routine: Routine
  cats: Cat[]
  exOpts: ExOpt[]
  people: Person[]
  onChanged: () => void
}) {
  const { session } = useAuth()
  const [name, setName] = useState(routine.name)
  const [desc, setDesc] = useState(routine.description ?? '')
  const [res, setRes] = useState<RE[]>([])
  const [assigns, setAssigns] = useState<Assign[]>([])
  const [catId, setCatId] = useState(cats[0]?.id ?? '')
  const [exId, setExId] = useState('')
  const [q, setQ] = useState('')
  const [personId, setPersonId] = useState('')
  const [msg, setMsg] = useState<string | null>(null)

  async function load() {
    const a = await supabase
      .from('routine_exercises')
      .select('id,position,sets,reps,rest_seconds,exercises(name,sets,reps,rest_seconds)')
      .eq('routine_id', routine.id)
      .order('position')
    const b = await supabase
      .from('routine_assignments')
      .select('id,user_id,profiles!routine_assignments_user_id_fkey(full_name,phone)')
      .eq('routine_id', routine.id)
    if (a.error || b.error) return setMsg((a.error || b.error)!.message)
    setRes((a.data as unknown as RE[]) || [])
    setAssigns((b.data as unknown as Assign[]) || [])
  }
  useEffect(() => {
    load()
  }, [routine.id])

  async function saveInfo() {
    if (!name.trim()) return setMsg('Name is required.')
    const { error } = await supabase.from('routines').update({ name: name.trim(), description: desc.trim() || null }).eq('id', routine.id)
    setMsg(error ? error.message : 'Saved')
    onChanged()
  }
  async function addEx() {
    if (!exId) return
    const pos = res.length ? Math.max(...res.map((r) => r.position)) + 1 : 1
    const { error } = await supabase.from('routine_exercises').insert({ routine_id: routine.id, exercise_id: exId, position: pos })
    if (error) return setMsg(error.message)
    setExId('')
    load()
  }
  async function move(i: number, dir: -1 | 1) {
    const j = i + dir
    if (j < 0 || j >= res.length) return
    const order = [...res]
    ;[order[i], order[j]] = [order[j], order[i]]
    const updates = order.map((r, idx) => ({ id: r.id, position: idx + 1, old: r.position })).filter((u) => u.position !== u.old)
    await Promise.all(updates.map((u) => supabase.from('routine_exercises').update({ position: u.position }).eq('id', u.id)))
    load()
  }
  async function assign() {
    if (!personId) return
    const { error } = await supabase.from('routine_assignments').insert({
      gym_id: routine.gym_id,
      routine_id: routine.id,
      user_id: personId,
      assigned_by: session?.user.id
    })
    if (error) return setMsg(error.code === '23505' ? 'Already assigned to this member.' : error.message)
    setPersonId('')
    setMsg(null)
    load()
  }
  async function unassign(id: string) {
    const { error } = await supabase.from('routine_assignments').delete().eq('id', id)
    if (error) return setMsg(error.message)
    load()
  }
  async function deleteRoutine() {
    if (!window.confirm('Delete this routine and its assignments? Members keep their workout history.')) return
    const { error } = await supabase.from('routines').delete().eq('id', routine.id)
    if (error) return setMsg(error.message)
    onChanged()
  }

  const needle = q.trim().toLowerCase()
  const shownPeople = people.filter((p) => !needle || (p.full_name ?? '').toLowerCase().includes(needle) || (p.phone ?? '').includes(needle))

  return (
    <div className="mt-3 space-y-4 border-t border-neutral-800 pt-3">
      <div className="space-y-2">
        <input className={inp} value={name} onChange={(e) => setName(e.target.value)} placeholder="Routine name" />
        <textarea className={inp} rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Notes for the member (optional)" />
        <div className="flex gap-2">
          <button onClick={saveInfo} className={btn + ' bg-lime-400 text-black'}>Save</button>
          <button onClick={deleteRoutine} className={btn + ' border border-red-500 text-red-400'}>Delete routine</button>
        </div>
      </div>

      <div>
        <h3 className="mb-2 font-bold">Exercises</h3>
        <div className="space-y-2">
          {res.map((r, i) => (
            <Row key={r.id} re={r} first={i === 0} last={i === res.length - 1} onChanged={load} onMove={(d) => move(i, d)} />
          ))}
          {res.length === 0 && <p className="text-sm text-neutral-400">No exercises yet.</p>}
        </div>
        <div className="mt-3 space-y-2 rounded-xl bg-neutral-800 p-3">
          <select className={inp} value={catId} onChange={(e) => { setCatId(e.target.value); setExId('') }}>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className={inp} value={exId} onChange={(e) => setExId(e.target.value)}>
            <option value="">Choose an exercise</option>
            {exOpts.filter((x) => x.category_id === catId).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
          <button onClick={addEx} disabled={!exId} className={btn + ' border border-neutral-500'}>+ Add to routine</button>
        </div>
      </div>

      <div>
        <h3 className="mb-2 font-bold">Assigned to</h3>
        <div className="space-y-1">
          {assigns.map((a) => (
            <div key={a.id} className="flex justify-between rounded-lg bg-neutral-800 px-3 py-2 text-sm">
              <span>{a.profiles?.full_name ?? 'Unnamed'}</span>
              <button onClick={() => unassign(a.id)} className="text-xs text-neutral-400 underline">Remove</button>
            </div>
          ))}
          {assigns.length === 0 && <p className="text-sm text-neutral-400">Not assigned yet.</p>}
        </div>
        <div className="mt-3 space-y-2 rounded-xl bg-neutral-800 p-3">
          <input className={inp} placeholder="Search member by name or phone" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className={inp} value={personId} onChange={(e) => setPersonId(e.target.value)}>
            <option value="">Choose a member</option>
            {shownPeople.slice(0, 100).map((p) => <option key={p.id} value={p.id}>{p.full_name ?? 'Unnamed'} {p.phone ? '· ' + p.phone : ''}</option>)}
          </select>
          <button onClick={assign} disabled={!personId} className={btn + ' bg-lime-400 text-black'}>Assign to member</button>
        </div>
      </div>

      {msg && <p className="text-sm text-neutral-300">{msg}</p>}
    </div>
  )
}

export default function AdminRoutines() {
  const { session, profile, loading } = useAuth()
  const [routines, setRoutines] = useState<Routine[]>([])
  const [cats, setCats] = useState<Cat[]>([])
  const [exOpts, setExOpts] = useState<ExOpt[]>([])
  const [people, setPeople] = useState<Person[]>([])
  const [open, setOpen] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const isAdmin = profile?.role === 'admin' && profile.status === 'active'

  async function load() {
    const [r, c, e, p] = await Promise.all([
      supabase.from('routines').select('id,gym_id,name,description').order('created_at', { ascending: false }),
      supabase.from('workout_categories').select('id,name').order('sort_order'),
      supabase.from('exercises').select('id,name,category_id').eq('active', true).order('position'),
      supabase.from('profiles').select('id,full_name,phone').eq('role', 'member').not('status', 'in', '("rejected")').order('full_name').limit(1000)
    ])
    const bad = r.error || c.error || e.error || p.error
    if (bad) return setErr(bad.message)
    setErr(null)
    setRoutines((r.data as Routine[]) || [])
    setCats((c.data as Cat[]) || [])
    setExOpts((e.data as ExOpt[]) || [])
    setPeople((p.data as Person[]) || [])
  }
  useEffect(() => {
    if (isAdmin) load()
  }, [isAdmin])

  async function create() {
    const g = await supabase.from('gyms').select('id').limit(1).single()
    if (g.error) return setErr(g.error.message)
    const { data, error } = await supabase
      .from('routines')
      .insert({ gym_id: g.data.id, name: 'New routine', created_by: session?.user.id })
      .select('id')
      .single()
    if (error) return setErr(error.message)
    await load()
    setOpen(data.id)
  }

  if (loading || (session && !profile)) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />
  if (!isAdmin) return <p className="p-6">This area is for gym administrators only.</p>

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4 pb-16">
      <Link to="/admin" className="text-sm text-lime-400">← Admin</Link>
      <h1 className="text-2xl font-black">Personal routines</h1>
      <p className="text-xs text-neutral-500">
        Build a custom workout from the exercise library and assign it to one or more members. Members see it on their dashboard.
      </p>
      {err && <p className="rounded bg-red-900/50 p-3 text-sm">{err}</p>}

      <div className="space-y-3">
        {routines.map((r) => (
          <div key={r.id} className="rounded-2xl bg-neutral-900 p-4">
            <button onClick={() => setOpen(open === r.id ? null : r.id)} className="flex w-full justify-between text-left">
              <span className="font-bold">{r.name}</span>
              <span className="text-neutral-500">{open === r.id ? '▲' : '▼'}</span>
            </button>
            {open === r.id && (
              <RoutineEditor
                key={r.id}
                routine={r}
                cats={cats}
                exOpts={exOpts}
                people={people}
                onChanged={() => {
                  setOpen(null)
                  load()
                }}
              />
            )}
          </div>
        ))}
        {routines.length === 0 && <p className="text-sm text-neutral-400">No routines yet.</p>}
      </div>

      <button onClick={create} className={btn + ' bg-lime-400 text-black'}>+ New routine</button>
    </main>
  )
}
