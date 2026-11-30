/** Thin, refined progress bar. Gold gradient fill; shimmers once complete. */
export function ProgressBar({
  value,
  max,
  label,
  colour = 'gold',
  testId,
}: {
  value: number
  max: number
  label?: string
  colour?: 'gold' | 'red' | 'green'
  testId?: string
}) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  const done = value >= max && max > 0
  const fill = colour === 'red' ? 'var(--wine-gradient)' : colour === 'green' ? 'var(--pine-gradient)' : 'var(--gold-gradient)'
  return (
    <div data-testid={testId}>
      {label && (
        <div className="mb-2 flex items-baseline justify-between text-[0.95rem] font-semibold text-mist">
          <span className="tnum">{label}</span>
        </div>
      )}
      <div
        className="relative h-2.5 overflow-hidden rounded-full bg-white/[0.08] shadow-[inset_0_1px_2px_rgba(0,0,0,0.5)]"
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label={label}
      >
        <div
          className="relative h-full rounded-full transition-[width] duration-700 ease-[var(--ease-out-expo)]"
          style={{ width: `${pct}%`, background: fill, boxShadow: pct > 0 ? '0 0 12px rgba(240,196,96,.45)' : undefined }}
        >
          {done && (
            <div
              className="absolute inset-0 animate-shimmer rounded-full"
              style={{ backgroundImage: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,.55) 50%, transparent 100%)', backgroundSize: '200% 100%' }}
            />
          )}
        </div>
      </div>
    </div>
  )
}
