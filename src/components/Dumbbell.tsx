import { useEffect, useState } from 'react'
import { useAuth } from '../auth'

export function Dumbbell({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 80" className={className} aria-hidden="true">
      {/* bar */}
      <rect x="40" y="35" width="120" height="10" rx="5" fill="#737373" />
      <rect x="82" y="32" width="36" height="16" rx="3" fill="#a3a3a3" />
      {/* left plates */}
      <rect x="28" y="12" width="16" height="56" rx="5" fill="#a3e635" />
      <rect x="12" y="22" width="14" height="36" rx="5" fill="#84cc16" />
      {/* right plates */}
      <rect x="156" y="12" width="16" height="56" rx="5" fill="#a3e635" />
      <rect x="174" y="22" width="14" height="36" rx="5" fill="#84cc16" />
    </svg>
  )
}

export function DumbbellLoader({ label = 'Loading', size = 'w-40' }: { label?: string; size?: string }) {
  return (
    <div className="flex flex-col items-center" role="status" aria-live="polite">
      <Dumbbell className={`${size} fc-lift drop-shadow-[0_0_18px_rgba(163,230,53,0.45)]`} />
      <div className="fc-shadow mt-2 h-2 w-24 rounded-full bg-lime-400/30 blur-sm" />
      <p className="mt-4 text-sm font-semibold uppercase tracking-widest text-neutral-400">
        {label}
        <span className="fc-dot" style={{ animationDelay: '0s' }}>.</span>
        <span className="fc-dot" style={{ animationDelay: '0.2s' }}>.</span>
        <span className="fc-dot" style={{ animationDelay: '0.4s' }}>.</span>
      </p>
    </div>
  )
}

// Full-screen intro shown while the app starts, then fades away
export function SplashGate() {
  const { loading } = useAuth()
  const [minDone, setMinDone] = useState(false)
  const [gone, setGone] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setMinDone(true), 900)
    return () => clearTimeout(t)
  }, [])

  const ready = minDone && !loading
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => setGone(true), 400)
    return () => clearTimeout(t)
  }, [ready])

  if (gone) return null
  return (
    <div
      className={
        'fixed inset-0 z-50 flex flex-col items-center justify-center bg-neutral-950 transition-opacity duration-300 ' +
        (ready ? 'pointer-events-none opacity-0' : 'opacity-100')
      }
    >
      <DumbbellLoader label="Warming up" />
      <p className="mt-8 text-xs text-neutral-600">
        FC <span className="text-lime-400">WILSON GARDEN</span>
      </p>
    </div>
  )
}
