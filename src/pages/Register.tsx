import { useEffect, useState, FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../supabase'

type Plan = { id: string; name: string; price_inr: number }

const input = 'w-full rounded-xl bg-neutral-900 p-3 outline-none focus:ring-2 focus:ring-lime-400'

export default function Register() {
  const nav = useNavigate()
  const [plans, setPlans] = useState<Plan[]>([])
  const [f, setF] = useState({
    full_name: '',
    phone: '',
    email: '',
    password: '',
    date_of_birth: '',
    gender: '',
    plan_id: ''
  })
  const [busy, setBusy] = useState(false)
  const [agree, setAgree] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('plans')
      .select('id,name,price_inr')
      .eq('kind', 'membership')
      .order('sort_order')
      .then(({ data }) => setPlans((data as Plan[]) || []))
  }, [])

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) =>
    setF({ ...f, [k]: e.target.value })

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    if (f.password.length < 8) return setErr('Password must be at least 8 characters.')
    if (!f.plan_id) return setErr('Please choose a membership plan.')
    const dob = new Date(f.date_of_birth)
    const now = new Date()
    let age = now.getFullYear() - dob.getFullYear()
    if (now.getMonth() < dob.getMonth() || (now.getMonth() === dob.getMonth() && now.getDate() < dob.getDate())) age--
    if (age < 18)
      return setErr('Members under 18 need a parent or guardian to join at the gym. Please visit or call the gym.')
    if (!agree) return setErr('Please accept the Privacy Policy and Terms to continue.')
    setBusy(true)

    const { data, error } = await supabase.auth.signUp({
      email: f.email.trim(),
      password: f.password,
      options: {
        data: {
          full_name: f.full_name.trim(),
          phone: f.phone.trim(),
          date_of_birth: f.date_of_birth,
          gender: f.gender,
          consent: 'true'
        }
      }
    })
    if (error) {
      setBusy(false)
      return setErr(error.message)
    }
    if (!data.session) {
      setBusy(false)
      return setMsg('Account created. Please confirm your email, then log in to finish your membership request.')
    }

    const prof = await supabase.from('profiles').select('gym_id').eq('id', data.user!.id).single()
    if (prof.error || !prof.data) {
      setBusy(false)
      return setErr('Account created, but the request could not be saved: ' + (prof.error?.message ?? 'no profile'))
    }
    const ins = await supabase.from('memberships').insert({
      gym_id: prof.data.gym_id,
      user_id: data.user!.id,
      plan_id: f.plan_id,
      status: 'pending'
    })
    setBusy(false)
    if (ins.error) return setErr('Account created, but the request failed: ' + ins.error.message)
    nav('/pay')
  }

  if (msg)
    return (
      <main className="mx-auto max-w-xl p-6">
        <p className="rounded-xl bg-neutral-900 p-4">{msg}</p>
        <Link to="/login" className="mt-4 inline-block text-lime-400">
          Go to login
        </Link>
      </main>
    )

  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-3xl font-black">Join the club</h1>
      <p className="mt-1 text-sm text-neutral-400">
        Your request is reviewed by the gym. Your membership is activated only after payment is confirmed.
      </p>
      <form onSubmit={submit} className="mt-6 space-y-3">
        <input className={input} placeholder="Full name" required value={f.full_name} onChange={set('full_name')} />
        <input className={input} placeholder="Mobile number" required inputMode="tel" value={f.phone} onChange={set('phone')} />
        <input className={input} placeholder="Email" type="email" required value={f.email} onChange={set('email')} />
        <input className={input} placeholder="Password (min 8 characters)" type="password" required value={f.password} onChange={set('password')} />
        <label className="block text-sm text-neutral-400">
          Date of birth
          <input className={input + ' mt-1'} type="date" required value={f.date_of_birth} onChange={set('date_of_birth')} />
        </label>
        <select className={input} required value={f.gender} onChange={set('gender')}>
          <option value="">Gender</option>
          <option>Male</option>
          <option>Female</option>
          <option>Other</option>
          <option>Prefer not to say</option>
        </select>
        <select className={input} required value={f.plan_id} onChange={set('plan_id')}>
          <option value="">Choose a membership plan</option>
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} (₹{p.price_inr.toLocaleString('en-IN')})
            </option>
          ))}
        </select>
        <label className="flex items-start gap-3 text-sm text-neutral-300">
          <input type="checkbox" className="mt-1" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>
            I am 18 or older and I agree to the{' '}
            <Link to="/privacy" className="text-lime-400 underline">Privacy Policy</Link> and{' '}
            <Link to="/terms" className="text-lime-400 underline">Terms</Link>.
          </span>
        </label>
        {err && <p className="rounded bg-red-900/50 p-3 text-sm">{err}</p>}
        <button disabled={busy} className="w-full rounded-full bg-lime-400 py-3 font-bold text-black disabled:opacity-50">
          {busy ? 'Submitting…' : 'Submit request'}
        </button>
      </form>
      <p className="mt-4 text-sm text-neutral-400">
        Already a member? <Link to="/login" className="text-lime-400">Log in</Link>
      </p>
    </main>
  )
}
