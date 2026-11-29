import { useEffect, useRef } from 'react'
import { create } from 'zustand'
import { useApp } from '../store/appStore'
import { backend } from '../lib/backend'
import { config } from '../config'
import { t } from '../i18n'
import { detectArrival, shouldSend, type Fix } from '../lib/gpsLogic'

/** last successful location send (for the "your location is stale" hint) */
export const useGpsSend = create<{ lastSentAt: number | null; set: (ts: number | null) => void }>((set) => ({
  lastSentAt: null,
  set: (lastSentAt) => set({ lastSentAt }),
}))

const HEARTBEAT_MS = 60_000

/**
 * Watches GPS while the app is open (always – for my own dot + auto check-in)
 * and, if sharing is on, upserts my row in `locations` (throttled: ~15 s or 20 m).
 */
export function useGeoTracking() {
  const sharing = useApp((s) => s.sharing)
  const online = useApp((s) => s.online)
  const me = useApp((s) => s.me)

  const lastSent = useRef<Fix | null>(null)
  const latest = useRef<Fix | null>(null)
  const sending = useRef(false)
  const prevInside = useRef<Set<number>>(new Set())
  const deniedToasted = useRef(false)

  // send helper (reads live store state so it can be called from any callback)
  const send = useRef(async (force: boolean) => {
    const s = useApp.getState()
    const fix = latest.current
    if (!fix || !s.sharing || !s.me || !s.online || sending.current) return
    const now = Date.now()
    if (!force && !shouldSend(lastSent.current, fix, now, { minIntervalMs: config.locationMinIntervalMs, minDistanceM: config.locationMinDistanceM })) return
    sending.current = true
    try {
      await backend.upsertLocation({ lat: fix.lat, lng: fix.lng, accuracy: Math.round(fix.accuracy) })
      lastSent.current = { ...fix, ts: now }
      useGpsSend.getState().set(now)
    } catch (e) {
      console.warn('location upsert failed', e)
    } finally {
      sending.current = false
    }
  })

  // geolocation watch – runs for the whole member session
  useEffect(() => {
    if (!me) return
    if (!('geolocation' in navigator)) {
      useApp.getState().setGpsError('unavailable')
      return
    }
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const fix: Fix = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy ?? 999, ts: pos.timestamp || Date.now() }
        latest.current = fix
        const s = useApp.getState()
        s.setMyPosition(fix)
        if (s.gpsError) s.setGpsError(null)
        void send.current(false)
        handleArrival(fix)
      },
      (err) => {
        const s = useApp.getState()
        if (err.code === err.PERMISSION_DENIED) {
          s.setGpsError('denied')
          if (!deniedToasted.current) {
            deniedToasted.current = true
            s.toast(t('gpsDenied'), 'error', { ttl: 8000 })
          }
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          s.setGpsError('unavailable')
        }
        // TIMEOUT: keep watching silently
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    )
    return () => navigator.geolocation.clearWatch(id)

    function handleArrival(fix: Fix) {
      const s = useApp.getState()
      if (!s.me) return
      const checked = new Set(
        Object.values(s.checklist)
          .filter((c) => c.user_id === s.me!.id && c.kind === 'checkin' && c.stop_id != null)
          .map((c) => c.stop_id as number),
      )
      const { arrived, inside } = detectArrival(fix, s.stops, prevInside.current, checked)
      prevInside.current = inside
      for (const stop of arrived) {
        void s.checkIn(stop.id).then((isNew) => {
          if (!isNew) return
          useApp.getState().toast(t('autoCheckIn', { stop: stop.name }), 'success', { ttl: 5000 })
          navigator.vibrate?.(200)
        })
      }
    }
  }, [me?.id])

  // sharing toggled: on → send immediately, off → remove my row
  useEffect(() => {
    if (!me) return
    if (sharing) {
      void send.current(true)
    } else {
      lastSent.current = null
      useGpsSend.getState().set(null)
      // also on first mount with sharing off, so no stale row lingers
      backend.deleteLocation().catch((e) => console.warn('deleteLocation failed', e))
    }
  }, [sharing, me?.id])

  // back online → push the latest fix
  useEffect(() => {
    if (online && sharing) void send.current(true)
  }, [online, sharing])

  // heartbeat (keeps "seen x min ago" fresh while standing still) + resume on visible
  useEffect(() => {
    if (!me) return
    const iv = setInterval(() => {
      const last = lastSent.current
      if (!last || Date.now() - last.ts >= HEARTBEAT_MS) void send.current(true)
    }, 15_000)
    const onVis = () => {
      if (document.visibilityState === 'visible') void send.current(true)
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      clearInterval(iv)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [me?.id])
}
