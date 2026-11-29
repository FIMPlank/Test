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
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  const done = value >= max && max > 0
  const fill =
    colour === 'red'
      ? 'from-berry-600 to-berry-400'
      : colour === 'green'
        ? 'from-pine-700 to-pine-400'
        : 'from-gold-600 via-gold-500 to-gold-300'
  return (
    <div data-testid={testId}>
      {label && (
        <div className="mb-1.5 flex items-baseline justify-between text-lg font-bold">
          <span>{label}</span>
          {done && <span aria-hidden>⭐</span>}
        </div>
      )}
      <div
        className="relative h-6 overflow-hidden rounded-full border-2 border-white/20 bg-night-950"
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label={label}
      >
        <div
          className={`h-full rounded-full bg-gradient-to-r ${fill} shadow-[0_0_12px_rgba(255,212,92,0.5)] transition-[width] duration-500`}
          style={{ width: `${pct}%` }}
        />
        {/* festive candy-stripe sheen */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{ backgroundImage: 'repeating-linear-gradient(45deg, #fff 0 6px, transparent 6px 14px)' }}
        />
      </div>
    </div>
  )
}
