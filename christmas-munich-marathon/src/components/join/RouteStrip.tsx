import { Flag } from 'lucide-react'
import { SEED_STOPS } from '../../data/stops'

/** Tiny "the journey ahead" strip: numbered stops joined by a dotted gold line. */
export function RouteStrip() {
  const stops = SEED_STOPS
  return (
    <div className="px-1">
      <div className="relative flex items-center justify-between">
        <div className="absolute inset-x-3 top-1/2 h-px -translate-y-1/2 border-t border-dashed border-gold-400/50" />
        {stops.map((s, i) => {
          const last = i === stops.length - 1
          return (
            <span
              key={s.id}
              className={`tnum relative flex items-center justify-center rounded-full text-[0.7rem] font-bold ${
                last ? 'h-8 w-8 text-night-950' : 'h-6 w-6 border border-gold-400/40 bg-night-850 text-gold-200'
              }`}
              style={last ? { background: 'var(--gold-gradient)', boxShadow: '0 0 18px rgba(240,196,96,.55)' } : undefined}
            >
              {last ? <Flag size={15} strokeWidth={2.6} /> : s.order}
            </span>
          )
        })}
      </div>
      <div className="mt-2 flex justify-between text-[0.72rem] font-medium text-fog">
        <span className="truncate">{stops[0].name}</span>
        <span className="truncate text-right">{stops[stops.length - 1].name.replace(/^ZIEL:\s*/, '')}</span>
      </div>
    </div>
  )
}
