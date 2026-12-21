export type WeightPoint = { logged_on: string; weight_kg: number }

export default function WeightChart({ points }: { points: WeightPoint[] }) {
  if (points.length === 0)
    return <p className="text-sm text-neutral-400">No weight entries yet.</p>

  const W = 320
  const H = 170
  const PX = 34
  const PY = 24
  const ws = points.map((p) => Number(p.weight_kg))
  const lo = Math.floor(Math.min(...ws) - 1)
  const hi = Math.ceil(Math.max(...ws) + 1)
  const t = points.map((p) => new Date(p.logged_on).getTime())
  const t0 = Math.min(...t)
  const t1 = Math.max(...t)

  const x = (i: number) => (points.length === 1 ? W / 2 : PX + ((t[i] - t0) / (t1 - t0 || 1)) * (W - PX - 12))
  const y = (w: number) => H - PY - ((w - lo) / (hi - lo || 1)) * (H - 2 * PY)
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(Number(p.weight_kg)).toFixed(1)}`).join(' ')
  const fmt = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Weight progress chart">
      <line x1={PX} y1={y(lo)} x2={W - 8} y2={y(lo)} stroke="#404040" />
      <line x1={PX} y1={y(hi)} x2={W - 8} y2={y(hi)} stroke="#262626" />
      <text x={4} y={y(hi) + 4} fontSize="10" fill="#a3a3a3">{hi}</text>
      <text x={4} y={y(lo) + 4} fontSize="10" fill="#a3a3a3">{lo}</text>
      {points.length > 1 && <path d={path} fill="none" stroke="#a3e635" strokeWidth="2.5" strokeLinejoin="round" />}
      {points.map((p, i) => (
        <circle key={p.logged_on} cx={x(i)} cy={y(Number(p.weight_kg))} r="3.5" fill="#a3e635">
          <title>{`${fmt(p.logged_on)}: ${p.weight_kg} kg`}</title>
        </circle>
      ))}
      <text x={PX} y={H - 6} fontSize="10" fill="#a3a3a3">{fmt(points[0].logged_on)}</text>
      {points.length > 1 && (
        <text x={W - 8} y={H - 6} fontSize="10" fill="#a3a3a3" textAnchor="end">
          {fmt(points[points.length - 1].logged_on)}
        </text>
      )}
      <text x={W - 8} y={12} fontSize="10" fill="#a3a3a3" textAnchor="end">kg</text>
    </svg>
  )
}
