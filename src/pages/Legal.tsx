import { useEffect, useState } from 'react'
import { supabase } from '../supabase'

type Row = { title: string; body: string; updated_at: string }

function Body({ text }: { text: string }) {
  const blocks = text.trim().split(/\n{2,}/)
  return (
    <div className="space-y-4 text-neutral-300">
      {blocks.map((b, i) => {
        if (b.startsWith('## ')) return <h2 key={i} className="pt-2 text-xl font-extrabold text-white">{b.slice(3)}</h2>
        const lines = b.split('\n')
        if (lines.every((l) => l.startsWith('- ')))
          return (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {lines.map((l, j) => <li key={j}>{l.slice(2)}</li>)}
            </ul>
          )
        return <p key={i} className="whitespace-pre-line">{b}</p>
      })}
    </div>
  )
}

export default function Legal({ slug }: { slug: 'privacy' | 'terms' }) {
  const [row, setRow] = useState<Row | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setReady(false)
    supabase
      .from('legal_pages')
      .select('title,body,updated_at')
      .eq('slug', slug)
      .maybeSingle()
      .then(({ data }) => {
        setRow((data as Row | null) ?? null)
        setReady(true)
      })
  }, [slug])

  return (
    <main className="mx-auto max-w-xl px-5 pb-16 pt-8">
      {!ready && <p>Loading…</p>}
      {ready && !row && (
        <>
          <h1 className="text-3xl font-black">{slug === 'privacy' ? 'Privacy Policy' : 'Terms and Conditions'}</h1>
          <p className="mt-6 rounded-2xl bg-neutral-900 p-5 text-sm text-neutral-400">This page is being prepared and will be published soon.</p>
        </>
      )}
      {row && (
        <>
          <h1 className="mb-6 text-3xl font-black">{row.title}</h1>
          <Body text={row.body} />
        </>
      )}
    </main>
  )
}
