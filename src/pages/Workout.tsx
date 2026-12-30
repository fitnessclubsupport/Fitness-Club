import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'
import { Dumbbell } from '../components/Dumbbell'
import { Ring, Confetti, CountUp } from '../components/Fx'

type Cat = { id: string; slug: string; name: string; description: string | null }
type Ex = {
  id: string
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
}
type Log = { done: boolean; reps: number[] }
type Result = {
  exercises_completed: number
  sets_completed: number
  total_reps: number
  duration_seconds: number
  week_workouts: number
}

const DONE_MESSAGES = [
  'Another day, another victory!',
  'You showed up for yourself today.',
  'Discipline beats motivation. Keep going!'
]

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const firstNumber = (s: string) => parseInt(s, 10) || 10

function ExerciseCard({
  ex,
  log,
  enabled,
  onChange
}: {
  ex: Ex
  log: Log
  enabled: boolean
  onChange: (l: Log) => void
}) {
  const [reps, setReps] = useState(String(firstNumber(ex.reps)))

  function addSet() {
    const n = parseInt(reps, 10)
    if (!n || n < 1) return
    onChange({ ...log, reps: [...log.reps, Math.min(n, 500)] })
  }

  return (
    <div className={'rounded-2xl p-4 ' + (log.done ? 'bg-lime-400/15 ring-1 ring-lime-400' : 'bg-neutral-900')}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-bold">{ex.name}</p>
          <p className="text-sm text-neutral-400">
            {ex.sets} sets · {ex.reps} reps · rest {ex.rest_seconds}s
          </p>
        </div>
        <button
          disabled={!enabled}
          onClick={() => onChange({ ...log, done: !log.done })}
          className={
            'shrink-0 rounded-full px-3 py-1 text-xs font-bold disabled:opacity-40 ' +
            (log.done ? 'bg-lime-400 text-black' : 'border border-neutral-600')
          }
        >
          {log.done ? 'Done ✓' : 'Mark done'}
        </button>
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-lime-400">How to do it</summary>
        <div className="mt-3 space-y-3 text-neutral-300">
          {ex.image_url ? (
            <img src={ex.image_url} alt={ex.name} className="w-full rounded-xl" />
          ) : (
            <div className="rounded-xl bg-neutral-800 p-4 text-center text-xs text-neutral-500">
              Demonstration image not added yet. Ask your trainer to show you.
            </div>
          )}
          {ex.target_muscles && <p><span className="font-semibold text-white">Target muscles:</span> {ex.target_muscles}</p>}
          {ex.starting_position && <p><span className="font-semibold text-white">Starting position:</span> {ex.starting_position}</p>}
          {ex.technique && <p><span className="font-semibold text-white">Technique:</span> {ex.technique}</p>}
          {ex.steps.length > 0 && (
            <ol className="list-decimal space-y-1 pl-5">
              {ex.steps.map((s, i) => <li key={i}>{s}</li>)}
            </ol>
          )}
          {ex.safety_tips && <p><span className="font-semibold text-orange-400">Safety:</span> {ex.safety_tips}</p>}
          {ex.beginner_alternative && <p><span className="font-semibold text-white">Beginner option:</span> {ex.beginner_alternative}</p>}
        </div>
      </details>

      <div className="mt-3">
        <div className="flex items-center gap-2">
          <input
            type="number"
            inputMode="numeric"
            value={reps}
            onChange={(e) => setReps(e.target.value)}
            className="w-20 rounded-lg bg-neutral-800 p-2 text-center text-sm"
            aria-label="Reps"
          />
          <button
            disabled={!enabled}
            onClick={addSet}
            className="rounded-full border border-neutral-600 px-4 py-1.5 text-sm font-bold disabled:opacity-40"
          >
            + Log set
          </button>
          {log.reps.length > 0 && (
            <button onClick={() => onChange({ ...log, reps: log.reps.slice(0, -1) })} className="text-xs text-neutral-400 underline">
              Undo
            </button>
          )}
        </div>
        {log.reps.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {log.reps.map((r, i) => (
              <span key={i} className="rounded-full bg-neutral-800 px-3 py-1 text-xs">Set {i + 1}: {r}</span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default function Workout() {
  const { slug, id: routineId } = useParams()
  const { session, loading } = useAuth()
  const [cat, setCat] = useState<Cat | null>(null)
  const [exs, setExs] = useState<Ex[]>([])
  const [logs, setLogs] = useState<Record<string, Log>>({})
  const [ready, setReady] = useState(false)
  const [started, setStarted] = useState(false)
  const [startedAt, setStartedAt] = useState<string | null>(null)
  const [running, setRunning] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [goal, setGoal] = useState(3)
  const [message] = useState(() => DONE_MESSAGES[Math.floor(Math.random() * DONE_MESSAGES.length)])

  useEffect(() => {
    if (!session || (!slug && !routineId)) return
    ;(async () => {
      if (routineId) {
        const r = await supabase.from('routines').select('id,name,description').eq('id', routineId).maybeSingle()
        if (r.data) {
          setCat({ id: r.data.id, slug: '', name: r.data.name, description: r.data.description })
          const e = await supabase
            .from('routine_exercises')
            .select('position,sets,reps,rest_seconds,exercises(id,name,target_muscles,starting_position,technique,steps,sets,reps,rest_seconds,safety_tips,beginner_alternative,image_url,active)')
            .eq('routine_id', routineId)
            .order('position')
          if (e.error) setErr(e.error.message)
          const rows =
            (e.data as unknown as {
              sets: number | null
              reps: string | null
              rest_seconds: number | null
              exercises: (Ex & { active: boolean }) | null
            }[]) || []
          setExs(
            rows
              .filter((x, i, arr) => x.exercises && x.exercises.active && arr.findIndex((y) => y.exercises?.id === x.exercises!.id) === i)
              .map((x) => ({
                ...x.exercises!,
                sets: x.sets ?? x.exercises!.sets,
                reps: x.reps ?? x.exercises!.reps,
                rest_seconds: x.rest_seconds ?? x.exercises!.rest_seconds
              }))
          )
        }
        setReady(true)
        return
      }
      const c = await supabase.from('workout_categories').select('id,slug,name,description').eq('slug', slug).maybeSingle()
      if (c.data) {
        setCat(c.data as Cat)
        const e = await supabase
          .from('exercises')
          .select('id,name,target_muscles,starting_position,technique,steps,sets,reps,rest_seconds,safety_tips,beginner_alternative,image_url')
          .eq('category_id', c.data.id)
          .eq('active', true)
          .order('position')
        if (e.error) setErr(e.error.message)
        setExs((e.data as Ex[]) || [])
      }
      setReady(true)
    })()
  }, [session, slug, routineId])

  useEffect(() => {
    if (!started || !running) return
    const t = setInterval(() => setElapsed((x) => x + 1), 1000)
    return () => clearInterval(t)
  }, [started, running])

  useEffect(() => {
    if (!session) return
    supabase
      .from('profiles')
      .select('weekly_goal')
      .eq('id', session.user.id)
      .single()
      .then(({ data }) => {
        if (data?.weekly_goal) setGoal(data.weekly_goal)
      })
  }, [session])

  if (loading || (session && !ready)) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />
  if (!cat)
    return (
      <main className="mx-auto max-w-xl p-6">
        <p className="rounded-2xl bg-neutral-900 p-5">This workout is not available for your account right now.</p>
        <Link to="/member" className="mt-4 inline-block text-lime-400">Back to dashboard</Link>
      </main>
    )

  const getLog = (id: string): Log => logs[id] ?? { done: false, reps: [] }

  function start() {
    setStarted(true)
    setRunning(true)
    setStartedAt(new Date().toISOString())
  }

  async function finish() {
    setErr(null)
    setSaving(true)
    const details = exs.map((e) => ({ exercise_id: e.id, done: getLog(e.id).done, reps: getLog(e.id).reps }))
    const { data, error } = routineId
      ? await supabase.rpc('complete_routine_workout', { p_routine: cat!.id, p_started: startedAt, p_duration: elapsed, p_details: details })
      : await supabase.rpc('complete_workout', { p_category: cat!.id, p_started: startedAt, p_duration: elapsed, p_details: details })
    setSaving(false)
    if (error) return setErr(error.message)
    setRunning(false)
    setResult(data as Result)
  }

  if (result)
    return (
      <main className="mx-auto max-w-xl p-6 text-center">
        <Confetti />
        <Dumbbell className="fc-lift mx-auto w-44 drop-shadow-[0_0_18px_rgba(163,230,53,0.5)]" />
        <div className="fc-shadow mx-auto mt-1 h-2 w-24 rounded-full bg-lime-400/30 blur-sm" />
        <h1 className="mt-4 text-3xl font-black text-lime-400">Workout complete!</h1>
        <p className="mt-2 text-lg">{message}</p>
        <div className="mt-6 grid grid-cols-2 gap-3 text-left">
          {(
            [
              ['Exercises completed', result.exercises_completed],
              ['Sets completed', result.sets_completed],
              ['Total repetitions', result.total_reps],
              ['Duration', mmss(result.duration_seconds)]
            ] as [string, string | number][]
          ).map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-neutral-900 p-4">
              <p className="text-xs text-neutral-400">{k}</p>
              <p className="text-2xl font-black">{typeof v === 'number' ? <CountUp to={v} /> : v}</p>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-col items-center">
          <Ring value={result.week_workouts} max={goal} size={110} label={`${result.week_workouts}/${goal}`} />
          <p className="mt-2 text-sm text-neutral-300">workouts this week (goal {goal})</p>
        </div>
        <Link to="/member" className="mt-6 inline-block rounded-full bg-lime-400 px-6 py-3 font-bold text-black">
          Back to dashboard
        </Link>
      </main>
    )

  return (
    <main className="mx-auto max-w-xl space-y-4 p-5 pb-32">
      <Link to="/member" className="text-sm text-lime-400">← Back</Link>
      <h1 className="text-3xl font-black uppercase">{routineId ? cat.name : cat.name + ' day'}</h1>
      {cat.description && <p className="text-sm text-neutral-400">{cat.description}</p>}

      <div className="sticky top-14 z-10 flex items-center justify-between rounded-2xl bg-neutral-900/95 p-3 backdrop-blur">
        <p className="text-2xl font-black tabular-nums">{mmss(elapsed)}</p>
        {!started ? (
          <button onClick={start} className="rounded-full bg-lime-400 px-5 py-2 font-bold text-black">Start workout</button>
        ) : (
          <button onClick={() => setRunning(!running)} className="rounded-full border border-neutral-600 px-5 py-2 font-bold">
            {running ? 'Pause' : 'Resume'}
          </button>
        )}
      </div>
      {!started && <p className="text-xs text-neutral-500">Tap Start workout to log sets and mark exercises done.</p>}

      {err && <p className="rounded bg-red-900/50 p-3 text-sm">{err}</p>}

      {exs.map((e) => (
        <ExerciseCard
          key={e.id}
          ex={e}
          log={getLog(e.id)}
          enabled={started && running}
          onChange={(l) => setLogs({ ...logs, [e.id]: l })}
        />
      ))}
      {exs.length === 0 && <p className="text-neutral-400">No exercises have been added for this day yet.</p>}

      <p className="text-xs text-neutral-500">
        General fitness information, not medical advice. Stop if something hurts and ask a trainer if you are unsure.
        Exercises are reviewed by the gym team.
      </p>

      {started && (
        <div className="fixed inset-x-0 bottom-0 bg-gradient-to-t from-neutral-950 to-transparent p-4">
          <button
            disabled={saving}
            onClick={finish}
            className="mx-auto block w-full max-w-xl rounded-full bg-lime-400 py-4 text-xl font-black text-black disabled:opacity-60"
          >
            {saving ? 'Saving…' : "I'M DONE! 💪"}
          </button>
        </div>
      )}
    </main>
  )
}
