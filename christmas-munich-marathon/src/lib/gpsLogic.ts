/**
 * Pure, dependency-free GPS logic (unit-tested in tests/geo-logic.test.mjs
 * via `node --experimental-strip-types`). Keep this file free of imports.
 */
export interface Fix {
  lat: number
  lng: number
  accuracy: number
  ts: number
}
export interface StopLike {
  id: number
  lat: number
  lng: number
  radius_m: number
}

export function haversineM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000
  const r = (d: number) => (d * Math.PI) / 180
  const dLat = r(b.lat - a.lat)
  const dLng = r(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export interface ThrottleOpts {
  minIntervalMs: number // ~15 s
  minDistanceM: number // ~20 m
  /** never send faster than this, even when moving fast */
  floorMs?: number // 3 s
}

/** send if ≥ 15 s since last send, or moved ≥ 20 m (but not more often than every 3 s) */
export function shouldSend(last: Fix | null, fix: Fix, now: number, o: ThrottleOpts): boolean {
  if (!last) return true
  const elapsed = now - last.ts
  if (elapsed >= o.minIntervalMs) return true
  const floor = o.floorMs ?? 3000
  return elapsed >= floor && haversineM(last, fix) >= o.minDistanceM
}

/** a fix is usable for check-in if accuracy is decent */
export function usableForArrival(fix: Fix, stop: StopLike): boolean {
  return fix.accuracy <= Math.max(100, stop.radius_m * 2)
}

export function insideStop(fix: Fix, stop: StopLike): boolean {
  if (!usableForArrival(fix, stop)) return false
  return haversineM(fix, stop) <= stop.radius_m + Math.min(fix.accuracy, 30)
}

/**
 * Debounced arrival detection.
 * @param prevInside stop ids the previous fix was inside of
 * @param checkedIn stop ids already checked in (never re-trigger)
 * @returns arrived stops (by ascending distance) + the set to pass as prevInside next time
 */
export function detectArrival<S extends StopLike>(
  fix: Fix,
  stops: S[],
  prevInside: ReadonlySet<number>,
  checkedIn: ReadonlySet<number>,
): { arrived: S[]; inside: Set<number> } {
  const inside = new Set<number>()
  const arrived: { s: S; d: number }[] = []
  for (const s of stops) {
    if (!insideStop(fix, s)) continue
    inside.add(s.id)
    if (checkedIn.has(s.id)) continue
    // 2 consecutive fixes inside, or 1 very precise fix
    if (prevInside.has(s.id) || fix.accuracy <= 25) arrived.push({ s, d: haversineM(fix, s) })
  }
  arrived.sort((a, b) => a.d - b.d)
  return { arrived: arrived.map((x) => x.s), inside }
}

/** is a regroup timestamp worth alerting about? */
export function isFreshRegroup(regroupAt: string | null | undefined, lastSeen: string | null | undefined, now: number, windowMs = 10 * 60_000): boolean {
  if (!regroupAt) return false
  const t = Date.parse(regroupAt)
  if (Number.isNaN(t) || now - t > windowMs) return false
  if (lastSeen && Date.parse(lastSeen) >= t) return false
  return true
}

export function isStale(updatedAt: string, now: number, staleAfterMs: number): boolean {
  return now - Date.parse(updatedAt) > staleAfterMs
}
