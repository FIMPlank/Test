export interface Profile {
  id: string
  display_name: string
  emoji: string
  color: string
  created_at: string
}

export interface Stop {
  id: number
  order: number
  name: string
  subtitle: string | null
  lat: number
  lng: number
  radius_m: number
}

/** gluehwein: one per user per stop · treat: any stop, goal = 4 total · checkin: auto/ manual arrival */
export type ChecklistKind = 'gluehwein' | 'treat' | 'checkin'

export interface ChecklistEntry {
  id: string // client-generated uuid (optimistic UI)
  user_id: string
  stop_id: number | null
  kind: ChecklistKind
  label: string | null
  created_at: string
}

export interface LocationRow {
  user_id: string
  lat: number
  lng: number
  accuracy: number | null
  updated_at: string
  /** set when the user hits "I'm lost / regroup" */
  regroup_at: string | null
}

export interface Photo {
  id: string // client-generated uuid → idempotent uploads
  user_id: string
  stop_id: number | null
  storage_path: string
  caption: string | null
  width: number | null
  height: number | null
  created_at: string
}

export type Change<T> = { type: 'upsert'; row: T } | { type: 'delete'; key: string }

export interface Snapshot {
  profiles: Profile[]
  stops: Stop[]
  checklist: ChecklistEntry[]
  locations: LocationRow[]
  photos: Photo[]
}

export interface SubscribeHandlers {
  profiles?: (c: Change<Profile>) => void
  checklist?: (c: Change<ChecklistEntry>) => void
  /** key for delete = user_id */
  locations?: (c: Change<LocationRow>) => void
  photos?: (c: Change<Photo>) => void
  status?: (s: 'connected' | 'connecting' | 'disconnected') => void
}

export interface JoinInput {
  displayName: string
  emoji: string
  color: string
  groupCode: string
}

export class BackendError extends Error {
  code: 'bad_code' | 'not_member' | 'network' | 'unknown'
  constructor(code: BackendError['code'], message?: string) {
    super(message ?? code)
    this.code = code
  }
}

export interface UploadPhotoInput {
  id: string
  blob: Blob
  stop_id: number | null
  caption: string | null
  width: number
  height: number
  created_at: string
}

export interface Backend {
  mode: 'supabase' | 'demo'
  /** returns the current member profile if a session exists on this device AND the user has joined */
  restore(): Promise<Profile | null>
  /** signs in anonymously (if needed) and joins the group; throws BackendError('bad_code') */
  join(input: JoinInput): Promise<Profile>
  updateProfile(patch: Partial<Pick<Profile, 'display_name' | 'emoji' | 'color'>>): Promise<Profile>
  signOut(): Promise<void>

  fetchAll(): Promise<Snapshot>
  /** realtime; returns unsubscribe */
  subscribe(h: SubscribeHandlers): () => void

  /** idempotent on entry.id */
  addChecklistEntry(entry: Omit<ChecklistEntry, 'created_at'> & { created_at?: string }): Promise<ChecklistEntry>
  deleteChecklistEntry(id: string): Promise<void>

  upsertLocation(l: { lat: number; lng: number; accuracy: number | null; regroup?: boolean }): Promise<void>
  /** pause sharing → remove my row so nobody sees a stale position */
  deleteLocation(): Promise<void>

  /** idempotent on input.id (safe to retry) */
  uploadPhoto(input: UploadPhotoInput): Promise<Photo>
  /** displayable URL (signed URL in supabase, object URL in demo) */
  photoUrl(photo: Photo): Promise<string>
  deletePhoto(photo: Photo): Promise<void>
}
