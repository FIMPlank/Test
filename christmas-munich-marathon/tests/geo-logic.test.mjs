// run: node --experimental-strip-types tests/geo-logic.test.mjs
import assert from 'node:assert/strict'
import { detectArrival, haversineM, isFreshRegroup, isStale, shouldSend } from '../src/lib/gpsLogic.ts'

const o = { minIntervalMs: 15000, minDistanceM: 20 }
const base = { lat: 48.1373, lng: 11.5755, accuracy: 10, ts: 0 }
const north = (m) => ({ ...base, lat: base.lat + m / 111320 })

// throttle
assert.equal(shouldSend(null, base, 0, o), true)
assert.equal(shouldSend(base, base, 5000, o), false, 'no move, 5 s')
assert.equal(shouldSend(base, base, 15000, o), true, '15 s elapsed')
assert.equal(shouldSend(base, north(25), 4000, o), true, 'moved 25 m after 4 s')
assert.equal(shouldSend(base, north(25), 1000, o), false, 'floor 3 s')
assert.equal(shouldSend(base, north(10), 8000, o), false, 'moved only 10 m')
assert.ok(Math.abs(haversineM(base, north(100)) - 100) < 1)

// arrival
const stops = [{ id: 5, lat: base.lat, lng: base.lng, radius_m: 75 }, { id: 6, lat: 48.1351, lng: 11.5762, radius_m: 75 }]
const fuzzy = { ...north(60), accuracy: 40 }
let r = detectArrival(fuzzy, stops, new Set(), new Set())
assert.deepEqual(r.arrived, [], 'first fuzzy fix → wait')
assert.ok(r.inside.has(5))
r = detectArrival(fuzzy, stops, r.inside, new Set())
assert.deepEqual(r.arrived.map((s) => s.id), [5], 'second consecutive fix → arrive')
r = detectArrival({ ...north(30), accuracy: 15 }, stops, new Set(), new Set())
assert.deepEqual(r.arrived.map((s) => s.id), [5], 'precise fix → arrive immediately')
r = detectArrival({ ...north(30), accuracy: 15 }, stops, new Set(), new Set([5]))
assert.deepEqual(r.arrived, [], 'already checked in')
r = detectArrival({ ...north(30), accuracy: 300 }, stops, new Set([5]), new Set())
assert.deepEqual(r.arrived, [], 'terrible accuracy ignored')
r = detectArrival({ ...north(200), accuracy: 10 }, stops, new Set(), new Set())
assert.deepEqual(r.arrived, [], 'too far')

// regroup + stale
const now = Date.parse('2026-12-10T18:00:00Z')
assert.equal(isFreshRegroup('2026-12-10T17:55:00Z', undefined, now), true)
assert.equal(isFreshRegroup('2026-12-10T17:45:00Z', undefined, now), false, 'older than 10 min')
assert.equal(isFreshRegroup('2026-12-10T17:55:00Z', '2026-12-10T17:55:00Z', now), false, 'already seen')
assert.equal(isFreshRegroup(null, undefined, now), false)
assert.equal(isStale('2026-12-10T17:45:00Z', now, 600000), true)
assert.equal(isStale('2026-12-10T17:55:00Z', now, 600000), false)

console.log('geo-logic: all tests passed')
