import { useEffect, useMemo, useRef, useState } from 'react'
import { useT } from '../i18n'
import { useApp } from '../store/appStore'
import { useUploads } from '../store/uploadStore'
import { enqueuePhotos, isPendingPhoto } from '../lib/uploadQueue'
import { usePhotoUrl } from '../hooks/usePhotoUrl'
import type { Photo } from '../lib/backend/types'
import { Avatar } from '../components/Avatar'
import { PhotoViewer } from '../components/PhotoViewer'

export function PhotosScreen() {
  const t = useT()
  const photosById = useApp((s) => s.photos)
  const stops = useApp((s) => s.stops)
  const profiles = useApp((s) => s.profiles)
  const input = useRef<HTMLInputElement>(null)
  const [caption, setCaption] = useState('')
  const [busy, setBusy] = useState(false)
  const [stopFilter, setStopFilter] = useState<number | null>(null)
  const [personFilter, setPersonFilter] = useState<string | null>(null)
  const [viewer, setViewer] = useState<number | null>(null)

  const photos = useMemo(
    () =>
      Object.values(photosById)
        .filter((p) => (stopFilter == null || p.stop_id === stopFilter) && (personFilter == null || p.user_id === personFilter))
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [photosById, stopFilter, personFilter],
  )
  const people = useMemo(() => {
    const ids = new Set(Object.values(photosById).map((p) => p.user_id))
    return Object.values(profiles).filter((p) => ids.has(p.id))
  }, [photosById, profiles])

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    try {
      const n = await enqueuePhotos([...files], caption)
      if (n) setCaption('')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-4 p-4 pb-8">
      <div className="card space-y-3">
        <input ref={input} type="file" accept="image/*" capture="environment" multiple className="hidden" data-testid="camera-input" onChange={(e) => onFiles(e.target.files)} />
        <button
          className="btn-red flex !min-h-24 w-full !rounded-3xl border-4 border-gold-400 text-2xl"
          onClick={() => input.current?.click()}
          disabled={busy}
          data-testid="camera-button"
        >
          <span className="text-4xl">📸</span> {busy ? t('uploading') : t('takePhotoLong')}
        </button>
        <input className="input" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder={t('captionPlaceholder')} maxLength={140} enterKeyHint="done" />
        <UploadStatusRow />
      </div>

      <div className="space-y-2">
        <h2 className="font-display text-2xl font-bold text-gold-400">{t('gallery')}</h2>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label={t('filterAllStops')}>
          <FilterChip active={stopFilter == null} onClick={() => setStopFilter(null)}>
            {t('filterAllStops')}
          </FilterChip>
          {stops.map((s) => (
            <FilterChip key={s.id} active={stopFilter === s.id} onClick={() => setStopFilter(stopFilter === s.id ? null : s.id)}>
              <span className="font-black text-gold-400">{s.order}</span> {s.name}
            </FilterChip>
          ))}
        </div>
        {people.length > 0 && (
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label={t('filterAllPeople')}>
            <FilterChip active={personFilter == null} onClick={() => setPersonFilter(null)}>
              {t('filterAllPeople')}
            </FilterChip>
            {people.map((p) => (
              <FilterChip key={p.id} active={personFilter === p.id} onClick={() => setPersonFilter(personFilter === p.id ? null : p.id)}>
                <Avatar profile={p} size={28} /> {p.display_name}
              </FilterChip>
            ))}
          </div>
        )}
      </div>

      {photos.length === 0 ? (
        <div className="card text-center text-lg text-white/70">{t('noPhotos')}</div>
      ) : (
        <div className="grid grid-cols-3 gap-1.5" data-testid="photo-grid">
          {photos.map((p, i) => (
            <Thumb key={p.id} photo={p} onClick={() => setViewer(i)} />
          ))}
        </div>
      )}

      {viewer != null && <PhotoViewer photos={photos} index={viewer} onIndex={setViewer} onClose={() => setViewer(null)} />}
    </div>
  )
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={active} className={`chip shrink-0 whitespace-nowrap ${active ? 'border-gold-400 bg-gold-400 text-night-950' : 'bg-night-800 text-snow'}`}>
      {children}
    </button>
  )
}

function Thumb({ photo, onClick }: { photo: Photo; onClick: () => void }) {
  const url = usePhotoUrl(photo)
  const profiles = useApp((s) => s.profiles)
  const author = profiles[photo.user_id]
  const pending = isPendingPhoto(photo)
  return (
    <button onClick={onClick} className="relative aspect-square overflow-hidden rounded-xl bg-night-800" data-testid="photo-thumb">
      {url && <img src={url} alt={photo.caption ?? ''} loading="lazy" decoding="async" className="h-full w-full object-cover" />}
      {pending && (
        <span className="absolute inset-0 flex items-center justify-center bg-night-950/50">
          <span className="h-9 w-9 animate-spin rounded-full border-4 border-gold-400 border-t-transparent" />
        </span>
      )}
      {author && (
        <span className="absolute bottom-1 left-1">
          <Avatar profile={author} size={26} />
        </span>
      )}
    </button>
  )
}

function UploadStatusRow() {
  const t = useT()
  const items = useUploads((s) => s.items)
  const retryNow = useUploads((s) => s.retryNow)
  const [now, setNow] = useState(Date.now())
  const failing = items.filter((i) => i.status === 'failed')
  useEffect(() => {
    if (!failing.length) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [failing.length])
  if (!items.length) return null
  const uploading = items.some((i) => i.status === 'uploading')
  const nextRetry = failing.length ? Math.max(0, Math.ceil((Math.min(...failing.map((f) => f.nextAttemptAt)) - now) / 1000)) : 0
  return (
    <div className="flex items-center gap-3 rounded-2xl border-2 border-gold-500/40 bg-night-950/60 px-3 py-2" data-testid="upload-status" aria-live="polite">
      {uploading && <span className="h-6 w-6 shrink-0 animate-spin rounded-full border-[3px] border-gold-400 border-t-transparent" />}
      <div className="min-w-0 flex-1 text-base font-semibold">
        <div>{t('uploadQueue', { n: items.length })}</div>
        {failing.length > 0 && !uploading && <div className="text-sm text-berry-400">{t('uploadFailedRetry', { s: nextRetry })}</div>}
      </div>
      {failing.length > 0 && (
        <button className="btn-gold !min-h-12 shrink-0 !px-4 text-base" onClick={retryNow}>
          {t('uploadRetryNow')}
        </button>
      )}
    </div>
  )
}
