import { createStore, del, entries, set as idbSet } from 'idb-keyval'
import { backend } from './backend'
import type { Photo } from './backend/types'
import { compressImage } from './image'
import { nearestStop, uuid } from './geo'
import { useApp } from '../store/appStore'
import { useUploads, type UploadStatus } from '../store/uploadStore'
import { primePhotoUrl } from '../hooks/usePhotoUrl'
import { t } from '../i18n'

interface QueueItem {
  id: string
  blob: Blob
  user_id: string
  stop_id: number | null
  caption: string | null
  width: number
  height: number
  created_at: string
  attempts: number
  nextAttemptAt: number
  status: UploadStatus
  error: string | null
}

const store = createStore('cmm-upload-queue', 'items')
const items = new Map<string, QueueItem>()
let doneInBatch = 0
let loaded: Promise<void> | null = null
let running = false
let timer: ReturnType<typeof setTimeout> | null = null
let active = false

function publish() {
  useUploads.getState().setItems(
    [...items.values()]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map(({ id, status, attempts, nextAttemptAt, error }) => ({ id, status, attempts, nextAttemptAt, error })),
  )
}

function optimisticPhoto(q: QueueItem): Photo {
  return {
    id: q.id,
    user_id: q.user_id,
    stop_id: q.stop_id,
    storage_path: 'pending/' + q.id,
    caption: q.caption,
    width: q.width,
    height: q.height,
    created_at: q.created_at,
  }
}

async function save(q: QueueItem) {
  items.set(q.id, q)
  publish()
  try {
    await idbSet(q.id, q, store)
  } catch (e) {
    console.warn('upload queue persist failed', e)
  }
}

async function remove(id: string) {
  items.delete(id)
  publish()
  try {
    await del(id, store)
  } catch {
    /* ignore */
  }
}

function load() {
  if (!loaded)
    loaded = (async () => {
      try {
        const all = await entries<string, QueueItem>(store)
        const me = useApp.getState().me
        for (const [, q] of all) {
          if (me && q.user_id !== me.id) continue // someone else's leftovers on a shared device
          q.status = q.status === 'uploading' ? 'queued' : q.status
          items.set(q.id, q)
          primePhotoUrl(q.id, URL.createObjectURL(q.blob))
          useApp.getState().upsertPhotoLocal(optimisticPhoto(q))
        }
      } catch (e) {
        console.warn('upload queue load failed', e)
      }
      publish()
    })()
  return loaded
}

function backoff(attempts: number) {
  const base = Math.min(60_000, 2000 * 2 ** Math.max(0, attempts - 1))
  return base * (0.8 + Math.random() * 0.4)
}

function schedule() {
  if (timer) clearTimeout(timer)
  timer = null
  if (!active) return
  const next = [...items.values()].reduce((m, q) => Math.min(m, q.nextAttemptAt), Infinity)
  if (next === Infinity) return
  timer = setTimeout(() => void work(), Math.max(0, next - Date.now()))
}

async function work() {
  if (running || !active) return
  running = true
  try {
    await load()
    while (active) {
      if (!navigator.onLine) break // resumes on 'online'
      const now = Date.now()
      const q = [...items.values()]
        .filter((x) => x.nextAttemptAt <= now)
        .sort((a, b) => a.created_at.localeCompare(b.created_at))[0]
      if (!q) break
      await save({ ...q, status: 'uploading' })
      try {
        const saved = await backend.uploadPhoto({
          id: q.id,
          blob: q.blob,
          stop_id: q.stop_id,
          caption: q.caption,
          width: q.width,
          height: q.height,
          created_at: q.created_at,
        })
        await remove(q.id)
        useApp.getState().upsertPhotoLocal(saved)
        // one toast per batch, not per photo
        doneInBatch++
        if (items.size === 0) {
          useApp.getState().toast(doneInBatch > 1 ? `${t('uploadDone')} ×${doneInBatch}` : t('uploadDone'), 'success')
          doneInBatch = 0
        }
      } catch (e) {
        const attempts = q.attempts + 1
        await save({
          ...q,
          attempts,
          status: 'failed',
          error: String((e as Error)?.message ?? e),
          nextAttemptAt: Date.now() + backoff(attempts),
        })
      }
    }
  } finally {
    running = false
    schedule()
  }
}

function kick() {
  for (const q of items.values()) if (q.status === 'failed') items.set(q.id, { ...q, nextAttemptAt: Date.now() })
  publish()
  void work()
}

/** compress, queue (persisted in IndexedDB) and show instantly in the gallery */
export async function enqueuePhotos(files: File[], caption?: string): Promise<number> {
  const app = useApp.getState()
  const me = app.me
  if (!me) return 0
  await load()
  let stop_id: number | null = null
  if (app.myPosition) {
    const n = nearestStop(app.myPosition, app.stops)
    if (n && n.distance <= 400) stop_id = n.stop.id
  }
  let added = 0
  for (const file of files) {
    try {
      const { blob, width, height } = await compressImage(file)
      const q: QueueItem = {
        id: uuid(),
        blob,
        user_id: me.id,
        stop_id,
        caption: caption?.trim() || null,
        width,
        height,
        created_at: new Date().toISOString(),
        attempts: 0,
        nextAttemptAt: 0,
        status: 'queued',
        error: null,
      }
      primePhotoUrl(q.id, URL.createObjectURL(blob))
      useApp.getState().upsertPhotoLocal(optimisticPhoto(q))
      await save(q)
      added++
    } catch (e) {
      const msg = (e as Error)?.message === 'unsupported_image' ? t('photoUnsupported', { name: file.name || 'Foto' }) : String((e as Error)?.message ?? e)
      useApp.getState().toast(t('error', { msg }), 'error')
    }
  }
  void work()
  return added
}

export function isPendingPhoto(p: Pick<Photo, 'id' | 'storage_path'>) {
  return p.storage_path.startsWith('pending/') || items.has(p.id)
}

export function startUploadQueue(): () => void {
  active = true
  useUploads.setState({ _kick: kick })
  const onOnline = () => kick()
  window.addEventListener('online', onOnline)
  void work()
  return () => {
    active = false
    window.removeEventListener('online', onOnline)
    if (timer) clearTimeout(timer)
    timer = null
  }
}
