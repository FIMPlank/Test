import { create } from 'zustand'
import { backend } from '../lib/backend'
import type { Change, ChecklistEntry, LocationRow, Photo, Profile, Stop } from '../lib/backend/types'
import { SEED_STOPS } from '../data/stops'
import { uuid } from '../lib/geo'
import type { Lang } from '../i18n/strings'

export type Tab = 'map' | 'checklist' | 'group' | 'photos'
export interface Toast {
  id: string
  text: string
  kind: 'info' | 'success' | 'error' | 'alert'
  action?: { label: string; run: () => void }
  ttl: number
}
export interface MyPosition {
  lat: number
  lng: number
  accuracy: number
  ts: number
}

const LS = {
  lang: 'cmm.lang',
  sharing: 'cmm.sharing',
  wake: 'cmm.wakeLock',
}
function lsGet(k: string): string | null {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
function lsSet(k: string, v: string) {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* private mode */
  }
}

type ById<T> = Record<string, T>

function applyChange<T>(map: ById<T>, c: Change<T>, key: (r: T) => string): ById<T> {
  const next = { ...map }
  if (c.type === 'upsert') next[key(c.row)] = c.row
  else delete next[c.key]
  return next
}

export interface AppState {
  // session
  booting: boolean
  me: Profile | null
  // data
  profiles: ById<Profile>
  stops: Stop[]
  checklist: ById<ChecklistEntry>
  locations: ById<LocationRow> // by user_id
  photos: ById<Photo>
  // ui / device
  lang: Lang
  tab: Tab
  selectedStopId: number | null
  /** request for the map to fly somewhere (regroup "show", stop list tap) */
  mapFocus: { lat: number; lng: number; zoom?: number; nonce: number } | null
  online: boolean
  realtime: 'connected' | 'connecting' | 'disconnected'
  sharing: boolean
  wakeLockWanted: boolean
  myPosition: MyPosition | null
  gpsError: 'denied' | 'unavailable' | null
  toasts: Toast[]
  settingsOpen: boolean

  // actions
  boot(): Promise<void>
  setMe(p: Profile | null): void
  loadAll(): Promise<void>
  startRealtime(): () => void
  setLang(l: Lang): void
  setTab(t: Tab): void
  selectStop(id: number | null): void
  focusMap(lat: number, lng: number, zoom?: number): void
  setOnline(o: boolean): void
  setSharing(on: boolean): void
  setWakeLockWanted(on: boolean): void
  setMyPosition(p: MyPosition | null): void
  setGpsError(e: AppState['gpsError']): void
  setSettingsOpen(o: boolean): void
  toast(text: string, kind?: Toast['kind'], opts?: { action?: Toast['action']; ttl?: number }): void
  dismissToast(id: string): void

  // checklist (optimistic)
  toggleGluehwein(stopId: number): Promise<void>
  addTreat(label: string, stopId: number | null): Promise<void>
  checkIn(stopId: number): Promise<boolean>
  removeEntry(id: string): Promise<void>

  // photos (realtime/optimistic merge from upload queue)
  upsertPhotoLocal(p: Photo): void
  removePhotoLocal(id: string): void
}

export const useApp = create<AppState>((set, get) => ({
  booting: true,
  me: null,
  profiles: {},
  stops: SEED_STOPS,
  checklist: {},
  locations: {},
  photos: {},
  lang: (lsGet(LS.lang) as Lang) || 'de',
  tab: 'map',
  selectedStopId: null,
  mapFocus: null,
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  realtime: 'connecting',
  sharing: lsGet(LS.sharing) !== '0',
  wakeLockWanted: lsGet(LS.wake) === '1',
  myPosition: null,
  gpsError: null,
  toasts: [],
  settingsOpen: false,

  async boot() {
    try {
      const me = await backend.restore()
      set({ me })
    } catch (e) {
      console.warn('restore failed', e)
    } finally {
      set({ booting: false })
    }
  },
  setMe(p) {
    set({ me: p })
    if (p) set((s) => ({ profiles: { ...s.profiles, [p.id]: p } }))
  },
  async loadAll() {
    const snap = await backend.fetchAll()
    const by = <T,>(rows: T[], k: (r: T) => string) => Object.fromEntries(rows.map((r) => [k(r), r]))
    set((s) => ({
      profiles: by(snap.profiles, (p) => p.id),
      stops: snap.stops.length ? [...snap.stops].sort((a, b) => a.order - b.order) : s.stops,
      // keep optimistic entries that the server doesn't know yet
      checklist: { ...pendingOnly(s.checklist, snap.checklist), ...by(snap.checklist, (c) => c.id) },
      locations: by(snap.locations, (l) => l.user_id),
      photos: { ...s.photos, ...by(snap.photos, (p) => p.id) },
    }))
  },
  startRealtime() {
    return backend.subscribe({
      profiles: (c) => set((s) => ({ profiles: applyChange(s.profiles, c, (r) => r.id) })),
      checklist: (c) => set((s) => ({ checklist: applyChange(s.checklist, c, (r) => r.id) })),
      locations: (c) => set((s) => ({ locations: applyChange(s.locations, c, (r) => r.user_id) })),
      photos: (c) => set((s) => ({ photos: applyChange(s.photos, c, (r) => r.id) })),
      status: (r) => {
        const prev = get().realtime
        set({ realtime: r })
        // re-sync after reconnect so we don't miss events
        if (r === 'connected' && prev === 'disconnected') get().loadAll().catch(() => {})
      },
    })
  },
  setLang(l) {
    lsSet(LS.lang, l)
    document.documentElement.lang = l
    set({ lang: l })
  },
  setTab(tab) {
    set({ tab })
  },
  selectStop(id) {
    set({ selectedStopId: id })
  },
  focusMap(lat, lng, zoom) {
    set({ mapFocus: { lat, lng, zoom, nonce: Date.now() }, tab: 'map' })
  },
  setOnline(online) {
    set({ online })
    if (online) get().loadAll().catch(() => {})
  },
  setSharing(on) {
    lsSet(LS.sharing, on ? '1' : '0')
    set({ sharing: on })
  },
  setWakeLockWanted(on) {
    lsSet(LS.wake, on ? '1' : '0')
    set({ wakeLockWanted: on })
  },
  setMyPosition(p) {
    set({ myPosition: p })
  },
  setGpsError(gpsError) {
    set({ gpsError })
  },
  setSettingsOpen(settingsOpen) {
    set({ settingsOpen })
  },
  toast(text, kind = 'info', opts) {
    const id = uuid()
    const ttl = opts?.ttl ?? (kind === 'alert' ? 12000 : 3500)
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, kind, action: opts?.action, ttl }] }))
    if (ttl > 0) setTimeout(() => get().dismissToast(id), ttl)
  },
  dismissToast(id) {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
  },

  async toggleGluehwein(stopId) {
    const me = get().me
    if (!me) return
    const existing = Object.values(get().checklist).find(
      (c) => c.user_id === me.id && c.kind === 'gluehwein' && c.stop_id === stopId,
    )
    if (existing) await get().removeEntry(existing.id)
    else await optimisticAdd(set, get, { kind: 'gluehwein', stop_id: stopId, label: null })
  },
  async addTreat(label, stopId) {
    await optimisticAdd(set, get, { kind: 'treat', stop_id: stopId, label: label.trim() || null })
  },
  async checkIn(stopId) {
    const me = get().me
    if (!me) return false
    const already = Object.values(get().checklist).some(
      (c) => c.user_id === me.id && c.kind === 'checkin' && c.stop_id === stopId,
    )
    if (already) return false
    await optimisticAdd(set, get, { kind: 'checkin', stop_id: stopId, label: null })
    return true
  },
  async removeEntry(id) {
    const prev = get().checklist[id]
    if (!prev) return
    set((s) => {
      const next = { ...s.checklist }
      delete next[id]
      return { checklist: next }
    })
    try {
      await backend.deleteChecklistEntry(id)
    } catch (e) {
      set((s) => ({ checklist: { ...s.checklist, [id]: prev } })) // rollback
      get().toast(String((e as Error).message ?? e), 'error')
    }
  },

  upsertPhotoLocal(p) {
    set((s) => ({ photos: { ...s.photos, [p.id]: p } }))
  },
  removePhotoLocal(id) {
    set((s) => {
      const next = { ...s.photos }
      delete next[id]
      return { photos: next }
    })
  },
}))

/** ids created locally but not yet confirmed by the server */
const pendingIds = new Set<string>()
function pendingOnly(local: ById<ChecklistEntry>, _server: ChecklistEntry[]): ById<ChecklistEntry> {
  return Object.fromEntries(Object.entries(local).filter(([id]) => pendingIds.has(id)))
}

async function optimisticAdd(
  set: (fn: (s: AppState) => Partial<AppState>) => void,
  get: () => AppState,
  e: Pick<ChecklistEntry, 'kind' | 'stop_id' | 'label'>,
) {
  const me = get().me
  if (!me) return
  const entry: ChecklistEntry = { id: uuid(), user_id: me.id, created_at: new Date().toISOString(), ...e }
  pendingIds.add(entry.id)
  set((s) => ({ checklist: { ...s.checklist, [entry.id]: entry } }))
  // retry a few times – spotty mobile data at the markets
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const saved = await backend.addChecklistEntry(entry)
      pendingIds.delete(entry.id)
      set((s) => {
        if (!s.checklist[entry.id]) return {}
        const next = { ...s.checklist }
        // server may return an existing row (e.g. same Glühwein logged from another device) → re-key
        if (saved.id !== entry.id) delete next[entry.id]
        next[saved.id] = saved
        return { checklist: next }
      })
      return
    } catch (err) {
      if (!get().checklist[entry.id]) return // user removed it meanwhile
      await new Promise((r) => setTimeout(r, Math.min(30000, 1500 * 2 ** attempt)))
    }
  }
  pendingIds.delete(entry.id)
  set((s) => {
    const next = { ...s.checklist }
    delete next[entry.id]
    return { checklist: next }
  })
  get().toast('Speichern fehlgeschlagen', 'error')
}

// ---------- derived selectors ----------
export type StopStatus = 'done' | 'current' | 'upcoming'

export function entriesFor(checklist: ById<ChecklistEntry>, userId: string) {
  return Object.values(checklist).filter((c) => c.user_id === userId)
}

/** a stop is done for a user if they checked in or had a Glühwein there */
export function stopStatuses(stops: Stop[], checklist: ById<ChecklistEntry>, userId: string | undefined): Record<number, StopStatus> {
  const doneIds = new Set(
    userId
      ? entriesFor(checklist, userId)
          .filter((c) => c.kind !== 'treat' && c.stop_id != null)
          .map((c) => c.stop_id as number)
      : [],
  )
  const out: Record<number, StopStatus> = {}
  let currentAssigned = false
  for (const s of [...stops].sort((a, b) => a.order - b.order)) {
    if (doneIds.has(s.id)) out[s.id] = 'done'
    else if (!currentAssigned) {
      out[s.id] = 'current'
      currentAssigned = true
    } else out[s.id] = 'upcoming'
  }
  return out
}

export function scoreFor(checklist: ById<ChecklistEntry>, userId: string, treatGoal: number) {
  const mine = entriesFor(checklist, userId)
  const gluehwein = new Set(mine.filter((c) => c.kind === 'gluehwein').map((c) => c.stop_id)).size
  const treats = mine.filter((c) => c.kind === 'treat').length
  const checkins = new Set(mine.filter((c) => c.kind === 'checkin').map((c) => c.stop_id)).size
  return { gluehwein, treats, checkins, points: gluehwein * 2 + Math.min(treats, treatGoal) + checkins }
}
