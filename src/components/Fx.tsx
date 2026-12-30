import { useEffect, useMemo, useState } from 'react'

const reduced = () =>
  typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Numbers that count up from 0
export function CountUp({ to, ms = 900 }: { to: number; ms?: number }) {
  const [v, setV] = useState(reduced() ? to : 0)
  useEffect(() => {
    if (reduced()) return setV(to)
    let raf = 0
    const start = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / ms)
      setV(Math.round(to * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, ms])
  return <>{v}</>
}

// Circular progress ring that fills smoothly
export function Ring({
  value,
  max,
  size = 96,
  stroke = 9,
  label,
  caption,
  color = '#a3e635'
}: {
  value: number
  max: number
  size?: number
  stroke?: number
  label: string
  caption?: string
  color?: string
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = max > 0 ? Math.min(1, value / max) : 0
  const [p, setP] = useState(0)
  useEffect(() => {
    const t = setTimeout(() => setP(pct), 80)
    return () => clearTimeout(t)
  }, [pct])

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          className="-rotate-90"
          style={{ filter: pct >= 1 ? `drop-shadow(0 0 6px ${color})` : undefined }}
        >
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#262626" strokeWidth={stroke} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - p)}
            style={{ transition: 'stroke-dashoffset 1s ease-out' }}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-base font-black">{label}</span>
      </div>
      {caption && <p className="mt-1 text-center text-xs text-neutral-400">{caption}</p>}
    </div>
  )
}

// A flame that grows and glows as the streak grows
export function Flame({ streak }: { streak: number }) {
  const lit = streak > 0
  const size = Math.min(120, 44 + streak * 3)
  const glow = streak >= 30 ? 0.9 : streak >= 15 ? 0.7 : streak >= 7 ? 0.5 : streak >= 3 ? 0.3 : 0.15
  return (
    <svg
      viewBox="0 0 100 110"
      width={size}
      height={size * 1.1}
      className={lit ? 'fc-flicker shrink-0' : 'shrink-0'}
      style={{
        filter: lit ? `drop-shadow(0 0 ${6 + Math.min(streak, 30)}px rgba(251,146,60,${glow}))` : undefined,
        transition: 'width 0.6s ease, height 0.6s ease'
      }}
      role="img"
      aria-label={`${streak} day streak`}
    >
      <defs>
        <linearGradient id="fcFlame" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={lit ? '#ef4444' : '#525252'} />
          <stop offset="0.55" stopColor={lit ? '#f97316' : '#6b7280'} />
          <stop offset="1" stopColor={lit ? '#fde047' : '#9ca3af'} />
        </linearGradient>
      </defs>
      <path d="M50 4 C58 28 84 40 80 72 C78 92 64 104 50 104 C36 104 22 92 20 72 C18 54 32 46 38 30 C42 40 47 36 50 4 Z" fill="url(#fcFlame)" />
      <path d="M50 52 C56 64 68 70 66 84 C65 94 58 100 50 100 C42 100 35 94 34 84 C33 72 44 66 50 52 Z" fill={lit ? '#fef08a' : '#9ca3af'} opacity="0.85" />
    </svg>
  )
}

// Falling confetti for celebrations
export function Confetti({ count = 46 }: { count?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.6,
        dur: 2.2 + Math.random() * 1.6,
        size: 6 + Math.random() * 7,
        rot: Math.random() * 360,
        color: ['#a3e635', '#fb923c', '#fde047', '#ffffff', '#22d3ee'][i % 5],
        round: i % 3 === 0
      })),
    [count]
  )
  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="fc-confetti absolute top-[-14px]"
          style={{
            left: p.left + '%',
            width: p.size,
            height: p.size * 1.6,
            background: p.color,
            borderRadius: p.round ? '50%' : '2px',
            animationDelay: p.delay + 's',
            animationDuration: p.dur + 's',
            transform: `rotate(${p.rot}deg)`
          }}
        />
      ))}
    </div>
  )
}
