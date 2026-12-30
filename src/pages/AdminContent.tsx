import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'

type Tab = 'about' | 'services' | 'faqs' | 'testimonials' | 'gallery' | 'legal'

const inp = 'w-full rounded-lg bg-neutral-800 p-2 text-sm outline-none focus:ring-2 focus:ring-lime-400'
const btn = 'rounded-full px-4 py-1.5 text-sm font-bold disabled:opacity-50'
const nul = (s: string) => (s.trim() === '' ? null : s.trim())

/* ---------- shared helpers ---------- */
async function gymId() {
  const g = await supabase.from('gyms').select('id').limit(1).single()
  if (g.error) throw g.error
  return g.data.id as string
}

function useTable<T>(table: string, columns: string, order = 'sort_order') {
  const [rows, setRows] = useState<T[]>([])
  const [err, setErr] = useState<string | null>(null)
  async function load() {
    const { data, error } = await supabase.from(table).select(columns).order(order)
    if (error) setErr(error.message)
    else {
      setErr(null)
      setRows((data as unknown as T[]) || [])
    }
  }
  useEffect(() => {
    load()
  }, [])
  return { rows, err, setErr, load }
}

function Actions({ onSave, onDelete, msg }: { onSave: () => void; onDelete: () => void; msg: string | null }) {
  return (
    <div className="mt-2 flex items-center gap-2">
      <button onClick={onSave} className={btn + ' bg-lime-400 text-black'}>Save</button>
      <button onClick={onDelete} className={btn + ' border border-red-500 text-red-400'}>Delete</button>
      {msg && <span className="text-xs text-neutral-300">{msg}</span>}
    </div>
  )
}

/* ---------- About ---------- */
function About() {
  const [text, setText] = useState('')
  const [gid, setGid] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => {
    supabase.from('gym_settings').select('gym_id,about_text').limit(1).single().then(({ data, error }) => {
      if (error) return setMsg(error.message)
      setGid(data.gym_id)
      setText(data.about_text ?? '')
    })
  }, [])
  async function save() {
    const { error } = await supabase.from('gym_settings').update({ about_text: nul(text) }).eq('gym_id', gid!)
    setMsg(error ? error.message : 'Saved')
  }
  return (
    <div className="space-y-2">
      <textarea className={inp} rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write about the gym. Only include facts you can stand behind." />
      <div className="flex items-center gap-3">
        <button onClick={save} disabled={!gid} className={btn + ' bg-lime-400 text-black'}>Save</button>
        {msg && <span className="text-sm text-neutral-300">{msg}</span>}
      </div>
    </div>
  )
}

/* ---------- Services ---------- */
type Svc = { id: string; name: string; description: string | null; sort_order: number; active: boolean }
function SvcRow({ r, onChanged }: { r: Svc; onChanged: () => void }) {
  const [f, setF] = useState({ name: r.name, description: r.description ?? '', sort_order: String(r.sort_order), active: r.active })
  const [msg, setMsg] = useState<string | null>(null)
  async function save() {
    if (!f.name.trim()) return setMsg('Name is required.')
    const { error } = await supabase.from('services').update({ name: f.name.trim(), description: nul(f.description), sort_order: Number(f.sort_order) || 0, active: f.active }).eq('id', r.id)
    setMsg(error ? error.message : 'Saved')
  }
  async function del() {
    if (!window.confirm('Delete this service?')) return
    const { error } = await supabase.from('services').delete().eq('id', r.id)
    if (error) return setMsg(error.message)
    onChanged()
  }
  return (
    <div className="rounded-xl bg-neutral-900 p-3">
      <input className={inp} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Service name" />
      <textarea className={inp + ' mt-2'} rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Short description (optional)" />
      <div className="mt-2 flex items-center gap-3 text-sm">
        <input className={inp + ' !w-20'} inputMode="numeric" value={f.sort_order} onChange={(e) => setF({ ...f, sort_order: e.target.value })} aria-label="Order" />
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Show</label>
      </div>
      <Actions onSave={save} onDelete={del} msg={msg} />
    </div>
  )
}
function Services() {
  const { rows, err, setErr, load } = useTable<Svc>('services', 'id,name,description,sort_order,active')
  async function add() {
    try {
      const { error } = await supabase.from('services').insert({ gym_id: await gymId(), name: 'New service', sort_order: rows.length + 1, active: false })
      if (error) throw error
      load()
    } catch (e) {
      setErr((e as { message?: string }).message ?? 'Failed')
    }
  }
  return (
    <div className="space-y-3">
      {err && <p className="rounded bg-red-900/50 p-3 text-sm">{err}</p>}
      {rows.map((r) => <SvcRow key={r.id} r={r} onChanged={load} />)}
      <button onClick={add} className={btn + ' border border-neutral-600'}>+ Add service</button>
    </div>
  )
}

/* ---------- FAQs ---------- */
type FaqT = { id: string; question: string; answer: string; sort_order: number; active: boolean }
function FaqRow({ r, onChanged }: { r: FaqT; onChanged: () => void }) {
  const [f, setF] = useState({ question: r.question, answer: r.answer, sort_order: String(r.sort_order), active: r.active })
  const [msg, setMsg] = useState<string | null>(null)
  async function save() {
    if (!f.question.trim() || !f.answer.trim()) return setMsg('Question and answer are required.')
    const { error } = await supabase.from('faqs').update({ question: f.question.trim(), answer: f.answer.trim(), sort_order: Number(f.sort_order) || 0, active: f.active }).eq('id', r.id)
    setMsg(error ? error.message : 'Saved')
  }
  async function del() {
    if (!window.confirm('Delete this FAQ?')) return
    const { error } = await supabase.from('faqs').delete().eq('id', r.id)
    if (error) return setMsg(error.message)
    onChanged()
  }
  return (
    <div className="rounded-xl bg-neutral-900 p-3">
      <input className={inp} value={f.question} onChange={(e) => setF({ ...f, question: e.target.value })} placeholder="Question" />
      <textarea className={inp + ' mt-2'} rows={3} value={f.answer} onChange={(e) => setF({ ...f, answer: e.target.value })} placeholder="Answer" />
      <div className="mt-2 flex items-center gap-3 text-sm">
        <input className={inp + ' !w-20'} inputMode="numeric" value={f.sort_order} onChange={(e) => setF({ ...f, sort_order: e.target.value })} aria-label="Order" />
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Show</label>
      </div>
      <Actions onSave={save} onDelete={del} msg={msg} />
    </div>
  )
}
function Faqs() {
  const { rows, err, setErr, load } = useTable<FaqT>('faqs', 'id,question,answer,sort_order,active')
  async function add() {
    try {
      const { error } = await supabase.from('faqs').insert({ gym_id: await gymId(), question: 'New question', answer: 'Answer', sort_order: rows.length + 1, active: false })
      if (error) throw error
      load()
    } catch (e) {
      setErr((e as { message?: string }).message ?? 'Failed')
    }
  }
  return (
    <div className="space-y-3">
      {err && <p className="rounded bg-red-900/50 p-3 text-sm">{err}</p>}
      {rows.map((r) => <FaqRow key={r.id} r={r} onChanged={load} />)}
      <button onClick={add} className={btn + ' border border-neutral-600'}>+ Add FAQ</button>
    </div>
  )
}

/* ---------- Testimonials ---------- */
type Tst = { id: string; person_name: string; quote: string; authorised: boolean; sort_order: number }
function TstRow({ r, onChanged }: { r: Tst; onChanged: () => void }) {
  const [f, setF] = useState({ person_name: r.person_name, quote: r.quote, authorised: r.authorised, sort_order: String(r.sort_order) })
  const [msg, setMsg] = useState<string | null>(null)
  async function save() {
    if (!f.person_name.trim() || !f.quote.trim()) return setMsg('Name and quote are required.')
    const { error } = await supabase.from('testimonials').update({ person_name: f.person_name.trim(), quote: f.quote.trim(), authorised: f.authorised, sort_order: Number(f.sort_order) || 0 }).eq('id', r.id)
    setMsg(error ? error.message : 'Saved')
  }
  async function del() {
    if (!window.confirm('Delete this testimonial?')) return
    const { error } = await supabase.from('testimonials').delete().eq('id', r.id)
    if (error) return setMsg(error.message)
    onChanged()
  }
  return (
    <div className="rounded-xl bg-neutral-900 p-3">
      <input className={inp} value={f.person_name} onChange={(e) => setF({ ...f, person_name: e.target.value })} placeholder="Name as it should appear" />
      <textarea className={inp + ' mt-2'} rows={3} value={f.quote} onChange={(e) => setF({ ...f, quote: e.target.value })} placeholder="What they said, in their own words" />
      <label className="mt-2 flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={f.authorised} onChange={(e) => setF({ ...f, authorised: e.target.checked })} />
        <span>This person has given permission to publish this. Only then is it shown on the website.</span>
      </label>
      <input className={inp + ' mt-2 !w-20'} inputMode="numeric" value={f.sort_order} onChange={(e) => setF({ ...f, sort_order: e.target.value })} aria-label="Order" />
      <Actions onSave={save} onDelete={del} msg={msg} />
    </div>
  )
}
function Testimonials() {
  const { rows, err, setErr, load } = useTable<Tst>('testimonials', 'id,person_name,quote,authorised,sort_order')
  async function add() {
    try {
      const { error } = await supabase.from('testimonials').insert({ gym_id: await gymId(), person_name: 'Name', quote: 'Quote', authorised: false, sort_order: rows.length + 1 })
      if (error) throw error
      load()
    } catch (e) {
      setErr((e as { message?: string }).message ?? 'Failed')
    }
  }
  return (
    <div className="space-y-3">
      <p className="text-xs text-neutral-500">Never write testimonials yourself. Add only real words from real members who agreed.</p>
      {err && <p className="rounded bg-red-900/50 p-3 text-sm">{err}</p>}
      {rows.map((r) => <TstRow key={r.id} r={r} onChanged={load} />)}
      <button onClick={add} className={btn + ' border border-neutral-600'}>+ Add testimonial</button>
    </div>
  )
}

/* ---------- Gallery ---------- */
type Ph = { id: string; image_url: string; caption: string | null; sort_order: number; active: boolean }
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * scale)
  c.height = Math.round(bmp.height * scale)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not process the image'))), 'image/jpeg', 0.78))
}
const galPath = (url: string) => {
  const i = url.indexOf('/gallery/')
  return i < 0 ? null : decodeURIComponent(url.slice(i + 9).split('?')[0])
}
function PhotoRow({ r, onChanged }: { r: Ph; onChanged: () => void }) {
  const [cap, setCap] = useState(r.caption ?? '')
  const [active, setActive] = useState(r.active)
  const [msg, setMsg] = useState<string | null>(null)
  async function save() {
    const { error } = await supabase.from('gallery_images').update({ caption: nul(cap), active }).eq('id', r.id)
    setMsg(error ? error.message : 'Saved')
  }
  async function del() {
    if (!window.confirm('Delete this photo?')) return
    const { error } = await supabase.from('gallery_images').delete().eq('id', r.id)
    if (error) return setMsg(error.message)
    const p = galPath(r.image_url)
    if (p) await supabase.storage.from('gallery').remove([p])
    onChanged()
  }
  return (
    <div className="rounded-xl bg-neutral-900 p-3">
      <img src={r.image_url} alt="" className="max-h-48 rounded-lg" />
      <input className={inp + ' mt-2'} value={cap} onChange={(e) => setCap(e.target.value)} placeholder="Caption (optional)" />
      <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Show on website</label>
      <Actions onSave={save} onDelete={del} msg={msg} />
    </div>
  )
}
function Gallery() {
  const { rows, err, setErr, load } = useTable<Ph>('gallery_images', 'id,image_url,caption,sort_order,active')
  const [busy, setBusy] = useState(false)
  async function upload(file: File | null) {
    if (!file) return
    setBusy(true)
    try {
      if (!file.type.startsWith('image/')) throw new Error('Please choose an image.')
      const gid = await gymId()
      const blob = await shrink(file)
      const path = `${gid}/${Date.now()}.jpg`
      const up = await supabase.storage.from('gallery').upload(path, blob, { contentType: 'image/jpeg' })
      if (up.error) throw up.error
      const url = supabase.storage.from('gallery').getPublicUrl(path).data.publicUrl
      const { error } = await supabase.from('gallery_images').insert({ gym_id: gid, image_url: url, sort_order: rows.length + 1, active: true })
      if (error) throw error
      load()
    } catch (e) {
      setErr((e as { message?: string }).message ?? 'Upload failed')
    }
    setBusy(false)
  }
  return (
    <div className="space-y-3">
      <p className="text-xs text-neutral-500">
        Only upload photos you own or have permission to use. Get permission before showing identifiable members or staff.
      </p>
      {err && <p className="rounded bg-red-900/50 p-3 text-sm">{err}</p>}
      {rows.map((r) => <PhotoRow key={r.id} r={r} onChanged={load} />)}
      <label className={btn + ' inline-block cursor-pointer border border-neutral-600'}>
        {busy ? 'Uploading…' : '+ Add photo'}
        <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={(e) => upload(e.target.files?.[0] ?? null)} />
      </label>
    </div>
  )
}

/* ---------- Legal ---------- */
type LegalRow = { gym_id: string; slug: string; title: string; body: string; published: boolean }
function LegalEditor({ r }: { r: LegalRow }) {
  const [title, setTitle] = useState(r.title)
  const [body, setBody] = useState(r.body)
  const [published, setPublished] = useState(r.published)
  const [msg, setMsg] = useState<string | null>(null)
  const open = (body.match(/\[[^\]]+\]/g) ?? []).length

  async function save() {
    if (published && open > 0 && !window.confirm(`There are still ${open} [BRACKETED] items to fill in. Publish anyway?`)) return
    const { error } = await supabase
      .from('legal_pages')
      .update({ title: title.trim(), body, published, updated_at: new Date().toISOString() })
      .eq('gym_id', r.gym_id)
      .eq('slug', r.slug)
    setMsg(error ? error.message : 'Saved')
  }

  return (
    <div className="rounded-xl bg-neutral-900 p-3">
      <input className={inp} value={title} onChange={(e) => setTitle(e.target.value)} />
      <textarea className={inp + ' mt-2'} rows={14} value={body} onChange={(e) => setBody(e.target.value)} />
      <p className="mt-1 text-xs text-neutral-500">
        Use a line starting with ## for a heading, and lines starting with - for bullet points. Leave a blank line between paragraphs.
      </p>
      {open > 0 && <p className="mt-1 text-xs text-orange-400">{open} [BRACKETED] items still to fill in.</p>}
      <label className="mt-2 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} /> Published on the website
      </label>
      <div className="mt-2 flex items-center gap-3">
        <button onClick={save} className={btn + ' bg-lime-400 text-black'}>Save</button>
        {msg && <span className="text-xs text-neutral-300">{msg}</span>}
      </div>
    </div>
  )
}
function LegalTab() {
  const { rows, err } = useTable<LegalRow>('legal_pages', 'gym_id,slug,title,body,published', 'slug')
  return (
    <div className="space-y-3">
      <p className="text-xs text-neutral-500">
        These pages are drafts written by an AI assistant, not legal advice. Have a lawyer review them, fill in the [BRACKETED] items, then publish.
      </p>
      {err && <p className="rounded bg-red-900/50 p-3 text-sm">{err}</p>}
      {rows.map((r) => <LegalEditor key={r.slug} r={r} />)}
    </div>
  )
}

/* ---------- shell ---------- */
const TABS: [Tab, string][] = [
  ['about', 'About'],
  ['services', 'Services'],
  ['faqs', 'FAQs'],
  ['testimonials', 'Testimonials'],
  ['gallery', 'Gallery'],
  ['legal', 'Legal']
]

export default function AdminContent() {
  const { session, profile, loading } = useAuth()
  const [tab, setTab] = useState<Tab>('about')
  if (loading || (session && !profile)) return <p className="p-6">Loading…</p>
  if (!session) return <Navigate to="/login" replace />
  if (profile?.role !== 'admin' || profile.status !== 'active') return <p className="p-6">This area is for gym administrators only.</p>
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4 pb-16">
      <Link to="/admin" className="text-sm text-lime-400">← Admin</Link>
      <h1 className="text-2xl font-black">Website content</h1>
      <div className="flex gap-2 overflow-x-auto">
        {TABS.map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={'whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold ' + (tab === k ? 'bg-lime-400 text-black' : 'bg-neutral-900 text-neutral-300')}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'about' && <About />}
      {tab === 'services' && <Services />}
      {tab === 'faqs' && <Faqs />}
      {tab === 'testimonials' && <Testimonials />}
      {tab === 'gallery' && <Gallery />}
      {tab === 'legal' && <LegalTab />}
    </main>
  )
}
