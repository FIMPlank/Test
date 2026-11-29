import type { Stop } from './backend/types'

export type LatLng = [number, number]
export interface WalkingRoute {
  points: LatLng[]
  fallback: boolean
}

const ENDPOINT = 'https://routing.openstreetmap.de/routed-foot/route/v1/driving/'

function hash(s: string): string {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

function straight(stops: Stop[]): LatLng[] {
  return stops.map((s) => [s.lat, s.lng])
}

/** Walking route through all stops (in order). Fetched once, cached in localStorage; straight lines as fallback. */
export async function fetchWalkingRoute(stops: Stop[]): Promise<WalkingRoute> {
  const ordered = [...stops].sort((a, b) => a.order - b.order)
  if (ordered.length < 2) return { points: straight(ordered), fallback: true }
  const coords = ordered.map((s) => `${s.lng.toFixed(5)},${s.lat.toFixed(5)}`).join(';')
  const key = `cmm.route.${hash(coords)}`
  try {
    const cached = localStorage.getItem(key)
    if (cached) return { points: JSON.parse(cached) as LatLng[], fallback: false }
  } catch {
    /* ignore */
  }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 8000)
  try {
    const res = await fetch(`${ENDPOINT}${coords}?overview=full&geometries=geojson`, { signal: ctrl.signal })
    if (!res.ok) throw new Error(`route ${res.status}`)
    const json = await res.json()
    const line: [number, number][] | undefined = json?.routes?.[0]?.geometry?.coordinates
    if (!line?.length) throw new Error('no route')
    const points: LatLng[] = line.map(([lng, lat]) => [lat, lng])
    try {
      localStorage.setItem(key, JSON.stringify(points))
    } catch {
      /* quota */
    }
    return { points, fallback: false }
  } catch {
    return { points: straight(ordered), fallback: true }
  } finally {
    clearTimeout(timer)
  }
}
