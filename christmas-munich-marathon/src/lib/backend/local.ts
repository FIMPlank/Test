/**
 * DEMO backend — no server. Used when VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are unset.
 *
 * - "Tables" live in localStorage (prefix `cmm.demo.`), shared by all tabs of this browser.
 * - Changes are broadcast via BroadcastChannel('cmm-demo') (+ the `storage` event as fallback)
 *   and also delivered to subscribers in the same tab → behaves like Supabase Realtime.
 * - The SESSION (my user id) lives in sessionStorage ('cmm.demo.session'), so two tabs in the
 *   same browser are two different users — handy for testing realtime. Add `?persist=1` to the
 *   URL to keep the session in localStorage instead (survives closing the tab).
 * - Photo blobs are stored in IndexedDB (idb-keyval store 'cmm-demo-photos'/'blobs').
 * - "RLS" is emulated: you can only write rows that belong to you.
 */
import { createStore, get as idbGet, set as idbSet, del as idbDel } from 'idb-keyval'
import { config } from '../../config'
import { SEED_STOPS } from '../../data/stops'
import { uuid } from '../geo'
import {
  BackendError,
  type Backend,
  type Change,
  type ChecklistEntry,
  type LocationRow,
  type Photo,
  type Profile,
  type SubscribeHandlers,
} from './types'

const P = 'cmm.demo.'
const SESSION_KEY = 'cmm.demo.session'
type TableName = 'profiles' | 'checklist' | 'locations' | 'photos'
type RowOf = { profiles: Profile; checklist: ChecklistEntry; locations: LocationRow; photos: Photo }
type Msg = { table: TableName; change: Change<RowOf[TableName]> }

const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms + Math.random() * 60))

function persistSession(): boolean {
  try {
    return new URLSearchParams(location.search).get('persist') === '1'
  } catch {
    return false
  }
}
function sessionStore(): Storage {
  return persistSession() ? localStorage : sessionStorage
}

function read<T extends TableName>(t: T): Record<string, RowOf[T]> {
  try {
    return JSON.parse(localStorage.getItem(P + t) || '{}')
  } catch {
    return {}
  }
}
function write<T extends TableName>(t: T, data: Record<string, RowOf[T]>) {
  localStorage.setItem(P + t, JSON.stringify(data))
}

export function createLocalBackend(): Backend {
  const blobStore = createStore('cmm-demo-photos', 'blobs')
  const urlCache = new Map<string, string>()
  const subs = new Set<SubscribeHandlers>()
  const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('cmm-demo') : null

  const deliver = (m: Msg) => {
    for (const h of subs) {
      const fn = h[m.table] as ((c: Change<unknown>) => void) | undefined
      fn?.(m.change)
    }
  }
  channel?.addEventListener('message', (e: MessageEvent<Msg>) => deliver(e.data))
  // fallback for browsers without BroadcastChannel: diff via storage event
  if (!channel && typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (!e.key?.startsWith(P)) return
      const table = e.key.slice(P.length) as TableName
      if (!['profiles', 'checklist', 'locations', 'photos'].includes(table)) return
      const oldV: Record<string, unknown> = JSON.parse(e.oldValue || '{}')
      const newV: Record<string, unknown> = JSON.parse(e.newValue || '{}')
      for (const [k, v] of Object.entries(newV))
        if (JSON.stringify(oldV[k]) !== JSON.stringify(v)) deliver({ table, change: { type: 'upsert', row: v as never } })
      for (const k of Object.keys(oldV)) if (!(k in newV)) deliver({ table, change: { type: 'delete', key: k } })
    })
  }

  const emit = (m: Msg) => {
    deliver(m)
    channel?.postMessage(m)
  }

  const myId = (): string | null => {
    try {
      return sessionStore().getItem(SESSION_KEY)
    } catch {
      return null
    }
  }
  const requireMember = (): string => {
    const id = myId()
    if (!id || !read('profiles')[id]) throw new BackendError('not_member', 'Not a group member')
    return id
  }

  const backend: Backend = {
    mode: 'demo',

    async restore() {
      const id = myId()
      if (!id) return null
      return read('profiles')[id] ?? null
    },

    async join(input) {
      await delay()
      if (input.groupCode.trim().toLowerCase() !== config.demoGroupCode.trim().toLowerCase())
        throw new BackendError('bad_code', 'Wrong group code')
      let id = myId()
      if (!id) {
        id = uuid()
        sessionStore().setItem(SESSION_KEY, id)
      }
      const profiles = read('profiles')
      const profile: Profile = {
        id,
        display_name: input.displayName.trim().slice(0, 40),
        emoji: input.emoji,
        color: input.color,
        created_at: profiles[id]?.created_at ?? new Date().toISOString(),
      }
      profiles[id] = profile
      write('profiles', profiles)
      emit({ table: 'profiles', change: { type: 'upsert', row: profile } })
      return profile
    },

    async updateProfile(patch) {
      await delay()
      const id = requireMember()
      const profiles = read('profiles')
      const profile = { ...profiles[id], ...patch }
      if (patch.display_name !== undefined) profile.display_name = patch.display_name.trim().slice(0, 40)
      profiles[id] = profile
      write('profiles', profiles)
      emit({ table: 'profiles', change: { type: 'upsert', row: profile } })
      return profile
    },

    async signOut() {
      const id = myId()
      if (id) {
        const locs = read('locations')
        if (locs[id]) {
          delete locs[id]
          write('locations', locs)
          emit({ table: 'locations', change: { type: 'delete', key: id } })
        }
      }
      try {
        sessionStore().removeItem(SESSION_KEY)
      } catch {
        /* ignore */
      }
    },

    async fetchAll() {
      await delay()
      return {
        profiles: Object.values(read('profiles')),
        stops: SEED_STOPS,
        checklist: Object.values(read('checklist')),
        locations: Object.values(read('locations')),
        photos: Object.values(read('photos')),
      }
    },

    subscribe(h) {
      subs.add(h)
      h.status?.('connecting')
      setTimeout(() => subs.has(h) && h.status?.('connected'), 0)
      return () => {
        subs.delete(h)
      }
    },

    async addChecklistEntry(entry) {
      await delay()
      const id = requireMember()
      if (entry.user_id !== id) throw new BackendError('unknown', 'RLS: can only write own rows')
      const rows = read('checklist')
      if (rows[entry.id]) return rows[entry.id]
      if (entry.kind !== 'treat') {
        const dup = Object.values(rows).find((r) => r.user_id === id && r.kind === entry.kind && r.stop_id === entry.stop_id)
        if (dup) return dup
      }
      const row: ChecklistEntry = { ...entry, created_at: entry.created_at ?? new Date().toISOString() }
      rows[row.id] = row
      write('checklist', rows)
      emit({ table: 'checklist', change: { type: 'upsert', row } })
      return row
    },

    async deleteChecklistEntry(entryId) {
      await delay()
      const id = requireMember()
      const rows = read('checklist')
      const row = rows[entryId]
      if (!row) return
      if (row.user_id !== id) throw new BackendError('unknown', 'RLS: can only delete own rows')
      delete rows[entryId]
      write('checklist', rows)
      emit({ table: 'checklist', change: { type: 'delete', key: entryId } })
    },

    async upsertLocation(l) {
      await delay(60)
      const id = requireMember()
      const rows = read('locations')
      const now = new Date().toISOString()
      const row: LocationRow = {
        user_id: id,
        lat: l.lat,
        lng: l.lng,
        accuracy: l.accuracy,
        updated_at: now,
        regroup_at: l.regroup ? now : (rows[id]?.regroup_at ?? null),
      }
      rows[id] = row
      write('locations', rows)
      emit({ table: 'locations', change: { type: 'upsert', row } })
    },

    async deleteLocation() {
      await delay(60)
      const id = myId()
      if (!id) return
      const rows = read('locations')
      if (!rows[id]) return
      delete rows[id]
      write('locations', rows)
      emit({ table: 'locations', change: { type: 'delete', key: id } })
    },

    async uploadPhoto(input) {
      await delay(400)
      const id = requireMember()
      const rows = read('photos')
      if (rows[input.id]) return rows[input.id]
      const storage_path = `${id}/${input.id}.jpg`
      await idbSet(storage_path, input.blob, blobStore)
      const row: Photo = {
        id: input.id,
        user_id: id,
        stop_id: input.stop_id,
        storage_path,
        caption: input.caption,
        width: input.width,
        height: input.height,
        created_at: input.created_at,
      }
      rows[row.id] = row
      write('photos', rows)
      emit({ table: 'photos', change: { type: 'upsert', row } })
      return row
    },

    async photoUrl(photo) {
      const hit = urlCache.get(photo.id)
      if (hit) return hit
      const blob = await idbGet<Blob>(photo.storage_path, blobStore)
      if (!blob) throw new BackendError('unknown', 'photo blob missing')
      const url = URL.createObjectURL(blob)
      urlCache.set(photo.id, url)
      return url
    },

    async deletePhoto(photo) {
      await delay()
      const id = requireMember()
      if (photo.user_id !== id) throw new BackendError('unknown', 'RLS: can only delete own photos')
      const rows = read('photos')
      delete rows[photo.id]
      write('photos', rows)
      await idbDel(photo.storage_path, blobStore)
      const u = urlCache.get(photo.id)
      if (u) URL.revokeObjectURL(u)
      urlCache.delete(photo.id)
      emit({ table: 'photos', change: { type: 'delete', key: photo.id } })
    },
  }
  return backend
}
