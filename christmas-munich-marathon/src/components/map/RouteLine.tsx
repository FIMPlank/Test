import { useMemo } from 'react'
import { Polyline } from 'react-leaflet'
import type { LatLng } from '../../lib/route'
import type { Stop } from '../../lib/backend/types'

function nearestIndex(points: LatLng[], p: { lat: number; lng: number }, from = 0): number {
  let best = from
  let bestD = Infinity
  for (let i = from; i < points.length; i++) {
    const d = (points[i][0] - p.lat) ** 2 + (points[i][1] - p.lng) ** 2
    if (d < bestD) {
      bestD = d
      best = i
    }
  }
  return best
}

/**
 * Luminous gold route.
 * - walked part (up to the stop before the current one): dim pine
 * - next leg (previous stop → current stop): bright gold with flowing dashes
 * - rest: soft gold with a wide glow underlay
 */
export function RouteLine({ points, stops, currentStopId }: { points: LatLng[]; stops: Stop[]; currentStopId: number | null }) {
  const parts = useMemo(() => {
    if (points.length < 2) return null
    const sorted = [...stops].sort((a, b) => a.order - b.order)
    const empty: LatLng[] = []
    if (currentStopId == null) return { done: points, next: empty, rest: empty } // tour complete
    const curIdx = sorted.findIndex((s) => s.id === currentStopId)
    if (curIdx <= 0) return { done: empty, next: empty, rest: points } // nothing walked yet
    // walk along the polyline: index of each stop, monotonic
    let from = 0
    const idx: number[] = []
    for (const s of sorted) {
      from = nearestIndex(points, s, from)
      idx.push(from)
    }
    const a = idx[curIdx - 1]
    const b = idx[curIdx]
    return { done: points.slice(0, a + 1), next: points.slice(a, b + 1), rest: points.slice(b) }
  }, [points, stops, currentStopId])

  if (!parts) return null
  const base = { lineCap: 'round' as const, lineJoin: 'round' as const }
  return (
    <>
      {parts.done.length > 1 && (
        <>
          <Polyline positions={parts.done} pathOptions={{ ...base, color: '#2fb574', weight: 10, opacity: 0.12 }} interactive={false} />
          <Polyline positions={parts.done} pathOptions={{ ...base, color: '#5fd38d', weight: 3, opacity: 0.55 }} interactive={false} />
        </>
      )}
      {parts.rest.length > 1 && (
        <>
          <Polyline positions={parts.rest} pathOptions={{ ...base, color: '#f0c460', weight: 14, opacity: 0.1 }} interactive={false} />
          <Polyline positions={parts.rest} pathOptions={{ ...base, color: '#f0c460', weight: 3.5, opacity: 0.6, dashArray: '1 9' }} interactive={false} />
        </>
      )}
      {parts.next.length > 1 && (
        <>
          <Polyline positions={parts.next} pathOptions={{ ...base, color: '#f0c460', weight: 16, opacity: 0.18 }} interactive={false} />
          <Polyline positions={parts.next} pathOptions={{ ...base, color: '#f8d98a', weight: 4.5, opacity: 0.95 }} interactive={false} />
          <Polyline positions={parts.next} pathOptions={{ ...base, color: '#fff6dc', weight: 4.5, opacity: 0.9, className: 'cmm-route-flow' }} interactive={false} />
        </>
      )}
    </>
  )
}
