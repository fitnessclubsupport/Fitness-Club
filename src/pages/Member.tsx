import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'
import { Ring, Flame, CountUp } from '../components/Fx'

type Cat = { id: string; slug: string; name: string; description: string | null }
type Stats = { current: number; longest: number; total: number; today: boolean }
type Ms = { status: string; end_date: string | null; plans: { name: string } | null }
type Sess = {
  id: string
  completed_at: string
  duration_seconds: number
  exercises_completed: number
  sets_completed: number
  total_reps: number
  workout_categories: { name: string } | null
  routines: { name: string } | null
}
type RoutineLite = { id: string; name: string; description: string | null }

const MILESTONES = [3, 7, 15, 30, 50, 100]
const QUOTES = [
  'Discipline beats motivation. Keep going!',
  'You showed up for yourself. Do it again today.',
  'Small steps every day add up.',
  'Consistency is the real workout.',
  'Strong is built one session at a time.'
]
const ICONS: Record<string, string> = {
  chest: '💪',
  back: '🧗',
  biceps: '💪',
  triceps: '🔱',
  shoulders: '🏋️',
  legs: '🦵',
  'abs-core': '🔥',
  forearms: '🤝',
  cardio: '🏃',
  'full-body': '⚡',
  'rest-recovery': '😌'
}

function Calendar({ days }: { days: Set<string> }) {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth()
  const first = new Date(y, m, 1).getDay()
  const count = new Date(y, m + 1, 0).getDate()
  const key = (d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)]
  return (
    <div>
      <p className="mb-2 text-sm text-neutral-400">
        {now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
      </p>
      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <div key={i} className="text-neutral-500">{d}</div>
        ))}
        {cells.map((d, i) =>
          d === null ? (
            <div key={i} />
          ) : (
            <div
              key={i}
              className={
                'rounded-lg py-1.5 ' +
                (days.has(key(d)) ? 'bg-lime-400 font-bold text-black' : 'bg-neutral-800 text-neutral-400')
              }
            >
              {d}
            </div>
          )
        )}
      </div>
    </div>
  )
}

function pickMembership(list: Ms[]): Ms | null {
  const today = new Date().toLocaleDateString('en-CA')
  const act = list
    .filter((x) => x.status === 'active' && x.end_date && x.end_date >= today)
    .sort((a, b) => (b.end_date! > a.end_date! ? 1 : -1))
  if (act.length) return act[0]
  const sub = list.find((x) => x.status === 'payment_submitted')
  if (sub) return sub
  return list[0] ?? null
}

export default function Member() {
  const { session, profile, loading } = useAuth()
  const [cats, setCats] = useState<Cat[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [ms, setMs] = useState<Ms | null>(null)
  const [att, setAtt] = useState<Set<string>>(new Set())
  const [sessions, setSessions] = useState<Sess[]>([])
  const [routines, setRoutines] = useState<RoutineLite[]>([])
  const [goal, setGoal] = useState(3)
  const [ready, setReady] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!session) return
    ;(async () => {
      const now = new Date()
      const y = now.getFullYear()
      const mm = String(now.getMonth() + 1).padStart(2, '0')
      const last = new Date(y, now.getMonth() + 1, 0).getDate()
      const [c, s, m, a, w, r, gq] = await Promise.all([
        supabase.from('workout_categories').select('id,slug,name,description').order('sort_order'),
        supabase.rpc('my_streaks'),
        supabase
          .from('memberships')
          .select('status,end_date,plans(name)')
          .eq('user_id', session.user.id)
          .order('requested_at', { ascending: false })
          .limit(10),
        supabase.from('attendance').select('attended_on').gte('attended_on', `${y}-${mm}-01`).lte('attended_on', `${y}-${mm}-${last}`),
        supabase
          .from('workout_sessions')
          .select('id,completed_at,duration_seconds,exercises_completed,sets_completed,total_reps,workout_categories(name),routines(name)')
          .order('completed_at', { ascending: false })
          .limit(30),
        supabase.from('routine_assignments').select('routines(id,name,description)').eq('user_id', session.user.id).eq('active', true),
        supabase.from('profiles').select('weekly_goal').eq('id', session.user.id).single()
      ])
      const bad = c.error || s.error || m.error || a.error || w.error || r.error || gq.error
      if (bad) setErr(bad.message)
      setCats((c.data as Cat[]) || [])
      setStats((s.data as Stats) ?? null)
      setMs(pickMembership((m.data as unknown as Ms[]) || []))
      setRoutines(
        ((r.data as unknown as { routines: RoutineLite | null }[]) || [])
          .map((x) => x.routines)
          .filter((x): x is RoutineLite => !!x)
      )
      setAtt(new Set((a.data ?? []).map((r: { attended_on: string }) => r.attended_on)))
      setSessions((w.data as unknown as Sess[]) || [])
      setGoal(gq.data?.weekly_goal ?? 3)
      setReady(true)
    })()
  }, [session])

  if (loading || (session && (!profile || !ready))) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />

  const blocked = profile?.status === 'suspended' || profile?.status === 'rejected'
  const today = new Date().toLocaleDateString('en-CA')
  const unlocked =
    !blocked &&
    (ms?.status === 'payment_submitted' || (ms?.status === 'active' && !!ms.end_date && ms.end_date >= today))

  const daysLeft =
    ms?.status === 'active' && ms.end_date
      ? Math.round((new Date(ms.end_date).getTime() - new Date(today).getTime()) / 864e5)
      : null

  if (!unlocked)
    return (
      <main className="mx-auto max-w-xl p-6">
        <p className="rounded-2xl bg-neutral-900 p-5">
          Your member area is not active right now. Check your membership on your account page.
        </p>
        <div className="mt-4 flex gap-4">
          <Link to="/account" className="text-lime-400">My account</Link>
          <Link to="/renew" className="text-lime-400">Renew membership</Link>
        </div>
      </main>
    )

  const monday = new Date()
  monday.setHours(0, 0, 0, 0)
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  const weekCount = sessions.filter((s) => new Date(s.completed_at) >= monday).length
  const quote = QUOTES[Math.floor(Date.now() / 864e5) % QUOTES.length]
  const longest = stats?.longest ?? 0
  const nextMilestone = MILESTONES.find((n) => n > (stats?.current ?? 0))

  async function changeGoal(d: number) {
    const g = Math.min(7, Math.max(1, goal + d))
    if (g === goal) return
    setGoal(g)
    await supabase.from('profiles').update({ weekly_goal: g }).eq('id', session!.user.id)
  }

  return (
    <main className="mx-auto max-w-xl space-y-5 p-5 pb-16">
      <div>
        <h1 className="text-3xl font-black">Hi, {profile?.full_name?.split(' ')[0] ?? 'there'}</h1>
        <p className="text-sm text-neutral-400">
          {ms?.plans?.name}
          {ms?.status === 'active' && ms.end_date ? ' · valid until ' + ms.end_date : ' · payment awaiting verification'}
        </p>
        <Link to="/profile" className="text-sm text-lime-400">My profile</Link>
      </div>

      {err && <p className="rounded bg-red-900/50 p-3 text-sm">{err}</p>}

      {daysLeft !== null && daysLeft <= 7 && (
        <Link to="/renew" className="block rounded-2xl bg-orange-500/20 p-4 text-sm text-orange-300">
          {daysLeft === 0 ? 'Your membership ends today.' : `Your membership ends in ${daysLeft} days.`} Tap to renew.
        </Link>
      )}

      <section className="rounded-3xl bg-neutral-900 p-5">
        <div className="flex items-center gap-4">
          <Flame streak={stats?.current ?? 0} />
          <p className="text-4xl font-black leading-tight">
            <CountUp to={stats?.current ?? 0} /> DAY STREAK!
          </p>
        </div>
        <p className="mt-1 text-sm text-neutral-400">
          {stats?.today ? 'You are checked in today.' : 'Not checked in today yet.'}
        </p>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-neutral-800 p-3">
            <p className="text-xl font-black text-lime-400"><CountUp to={stats?.longest ?? 0} /></p>
            <p className="text-xs text-neutral-400">Longest streak</p>
          </div>
          <div className="rounded-xl bg-neutral-800 p-3">
            <p className="text-xl font-black text-lime-400"><CountUp to={stats?.total ?? 0} /></p>
            <p className="text-xs text-neutral-400">Total visits</p>
          </div>
          <div className="rounded-xl bg-neutral-800 p-3">
            <p className="text-xl font-black text-lime-400"><CountUp to={weekCount} /></p>
            <p className="text-xs text-neutral-400">Workouts this week</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2">
          <Ring value={weekCount} max={goal} label={`${weekCount}/${goal}`} caption="Workouts this week" />
          <Ring
            value={stats?.current ?? 0}
            max={nextMilestone ?? Math.max(1, stats?.current ?? 1)}
            label={nextMilestone ? `${stats?.current ?? 0}/${nextMilestone}` : '🏅'}
            caption={nextMilestone ? `To the ${nextMilestone}-day badge` : 'All badges won!'}
            color="#fb923c"
          />
          <Ring value={stats?.today ? 1 : 0} max={1} label={stats?.today ? '✓' : '0/1'} caption="Today's visit" color="#22d3ee" />
        </div>
        <div className="mt-3 flex items-center justify-center gap-3 text-xs text-neutral-400">
          Weekly goal
          <button onClick={() => changeGoal(-1)} aria-label="Lower goal" className="h-7 w-7 rounded-full border border-neutral-600 text-base text-white">−</button>
          <span className="font-bold text-white">{goal}</span>
          <button onClick={() => changeGoal(1)} aria-label="Raise goal" className="h-7 w-7 rounded-full border border-neutral-600 text-base text-white">+</button>
          workouts
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {MILESTONES.map((n) => (
            <span
              key={n}
              className={
                'rounded-full px-3 py-1 text-xs font-bold ' +
                (longest >= n ? 'bg-lime-400 text-black' : 'bg-neutral-800 text-neutral-500')
              }
            >
              {longest >= n ? '🏅' : '🔒'} {n} days
            </span>
          ))}
        </div>
      </section>

      {routines.length > 0 && (
        <section>
          <h2 className="text-xl font-extrabold">Your workouts from the gym</h2>
          <div className="mt-3 space-y-2">
            {routines.map((r) => (
              <Link key={r.id} to={'/routine/' + r.id} className="block rounded-2xl bg-neutral-900 p-4 active:scale-95">
                <p className="font-bold">{r.name}</p>
                {r.description && <p className="text-sm text-neutral-400">{r.description}</p>}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="text-2xl font-black uppercase leading-tight">What are we training today?</h2>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {cats.map((c) => (
            <Link
              key={c.id}
              to={'/workout/' + c.slug}
              className="rounded-2xl bg-neutral-900 p-4 active:scale-95"
            >
              <p className="text-2xl">{ICONS[c.slug] ?? '🏋️'}</p>
              <p className="mt-2 font-bold">{c.name}</p>
            </Link>
          ))}
        </div>
        {cats.length === 0 && !err && <p className="mt-3 text-sm text-neutral-400">No workouts have been added yet.</p>}
      </section>

      <section className="rounded-3xl bg-neutral-900 p-5">
        <Calendar days={att} />
      </section>

      <section>
        <h2 className="text-xl font-extrabold">Workout history</h2>
        <div className="mt-3 space-y-2">
          {sessions.slice(0, 5).map((s) => (
            <div key={s.id} className="rounded-xl bg-neutral-900 p-3 text-sm">
              <div className="flex justify-between">
                <span className="font-bold">{s.workout_categories?.name ?? s.routines?.name ?? 'Custom workout'}</span>
                <span className="text-neutral-400">
                  {new Date(s.completed_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                </span>
              </div>
              <p className="text-neutral-400">
                {s.exercises_completed} exercises · {s.sets_completed} sets · {s.total_reps} reps ·{' '}
                {Math.round(s.duration_seconds / 60)} min
              </p>
            </div>
          ))}
          {sessions.length === 0 && <p className="text-sm text-neutral-400">No workouts logged yet. Pick a muscle group above.</p>}
        </div>
      </section>

      <p className="rounded-2xl bg-neutral-900 p-4 text-center font-semibold text-lime-400">{quote}</p>
    </main>
  )
}
