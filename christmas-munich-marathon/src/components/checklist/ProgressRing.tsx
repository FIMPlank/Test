import { useId, type ReactNode } from 'react'

/** Circular progress with gradient stroke and a big tabular number in the middle. */
export function ProgressRing({
  value,
  max,
  size = 128,
  stroke = 11,
  tone = 'gold',
  icon,
  label,
  testId,
}: {
  value: number
  max: number
  size?: number
  stroke?: number
  tone?: 'gold' | 'wine'
  icon?: ReactNode
  label: string
  testId?: string
}) {
  const id = useId().replace(/:/g, '')
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = max > 0 ? Math.min(1, value / max) : 0
  const done = value >= max && max > 0
  const stops = tone === 'gold' ? ['#fff1c4', '#f0c460', '#e0a93a'] : ['#ffb3b3', '#ff6b6b', '#b5172b']
  const glow = tone === 'gold' ? 'rgba(240,196,96,.55)' : 'rgba(229,56,59,.55)'
  return (
    <div className="flex flex-col items-center gap-2.5" data-testid={testId}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90 overflow-visible" aria-hidden>
          <defs>
            <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={stops[0]} />
              <stop offset="50%" stopColor={stops[1]} />
              <stop offset="100%" stopColor={stops[2]} />
            </linearGradient>
          </defs>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth={stroke} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={`url(#g${id})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - pct)}
            style={{
              transition: 'stroke-dashoffset 900ms cubic-bezier(0.16,1,0.3,1)',
              filter: pct > 0 ? `drop-shadow(0 0 6px ${glow})` : undefined,
              opacity: pct > 0 ? 1 : 0,
            }}
          />
        </svg>
        <div
          className="absolute inset-0 flex flex-col items-center justify-center"
          role="progressbar"
          aria-valuenow={value}
          aria-valuemin={0}
          aria-valuemax={max}
          aria-label={label}
        >
          <span className={`mb-0.5 ${tone === 'gold' ? 'text-gold-300' : 'text-berry-300'}`}>{icon}</span>
          <span className="tnum font-display text-[2.1rem] font-semibold leading-none">
            {value}
            <span className="text-[1.05rem] font-medium text-fog"> / {max}</span>
          </span>
        </div>
        {done && <div className="pointer-events-none absolute inset-0 animate-glow rounded-full" />}
      </div>
      <div className="text-center text-[0.82rem] font-semibold uppercase tracking-[0.12em] text-mist">{label}</div>
    </div>
  )
}
