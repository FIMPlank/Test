import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, CloudUpload, Images, PenLine, RotateCw, Sparkles } from 'lucide-react'
import { useT } from '../i18n'
import { useApp } from '../store/appStore'
import { useUploads } from '../store/uploadStore'
import { enqueuePhotos } from '../lib/uploadQueue'
import { Avatar } from '../components/Avatar'
import { PhotoViewer } from '../components/PhotoViewer'
import { PhotoTile, Spinner } from '../components/photos/PhotoTile'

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

  const total = Object.keys(photosById).length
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
  const countByStop = useMemo(() => {
    const m: Record<number, number> = {}
    for (const p of Object.values(photosById)) if (p.stop_id != null) m[p.stop_id] = (m[p.stop_id] ?? 0) + 1
    return m
  }, [photosById])

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    navigator.vibrate?.(10)
    try {
      const n = await enqueuePhotos([...files], caption)
      if (n) setCaption('')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <section className="space-y-5 px-4 pb-6">
      <header className="flex items-end gap-3 px-1 pt-2">
        <div className="min-w-0 flex-1">
          <div className="eyebrow">{t('tabPhotos')}</div>
          <h1 className="font-display text-[2rem] font-semibold leading-tight">{t('gallery')}</h1>
        </div>
        <div className="tnum mb-1 flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[0.9rem] font-semibold text-mist">
          <Images size={16} className="text-gold-300" /> {total}
        </div>
      </header>

      {/* capture */}
      <div className="card space-y-3 !p-3">
        <input ref={input} type="file" accept="image/*" capture="environment" multiple className="hidden" data-testid="camera-input" onChange={(e) => onFiles(e.target.files)} />
        <button
          className="pressable relative flex h-[88px] w-full items-center gap-4 overflow-hidden rounded-[1.4rem] px-4 text-left text-white disabled:opacity-60"
          style={{
            background: 'linear-gradient(120deg, #ff6b6b 0%, #c81d34 38%, #8e1426 62%, #d99a2b 100%)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,.35), inset 0 0 0 1px rgba(255,220,150,.35), 0 18px 36px -14px rgba(229,56,59,.75), 0 6px 20px -10px rgba(240,196,96,.5)',
          }}
          onClick={() => input.current?.click()}
          disabled={busy}
          data-testid="camera-button"
        >
          {/* sheen */}
          <span className="pointer-events-none absolute -left-1/3 top-0 h-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
          <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white text-berry-600 shadow-[0_6px_18px_-6px_rgba(0,0,0,.6)]">
            {busy ? <Spinner size={28} /> : <Camera size={28} strokeWidth={2.2} />}
          </span>
          <span className="relative min-w-0 flex-1">
            <span className="block font-display text-[clamp(1.15rem,5.4vw,1.45rem)] font-semibold leading-tight">{busy ? t('uploading') : t('takePhotoLong')}</span>
          </span>
          <Sparkles size={22} className="relative shrink-0 text-gold-200" />
        </button>
        <label className="relative block">
          <PenLine size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-fog" />
          <input className="input !pl-11" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder={t('captionPlaceholder')} maxLength={140} enterKeyHint="done" />
        </label>
        <UploadStatus />
      </div>

      {/* filters */}
      <div className="-mx-4 space-y-2.5">
        <div className="no-scrollbar fade-x flex gap-2 overflow-x-auto px-4 py-0.5" role="group" aria-label={t('filterAllStops')}>
          <Chip active={stopFilter == null} onClick={() => setStopFilter(null)}>
            {t('filterAllStops')}
          </Chip>
          {stops.map((s) => (
            <Chip key={s.id} active={stopFilter === s.id} onClick={() => setStopFilter(stopFilter === s.id ? null : s.id)}>
              <span
                className={`tnum flex h-6 w-6 items-center justify-center rounded-full text-[0.75rem] font-bold ${stopFilter === s.id ? 'bg-night-950/85 text-gold-300' : 'bg-gold-400/15 text-gold-300'}`}
              >
                {s.order}
              </span>
              {s.name}
              {countByStop[s.id] ? <span className={`tnum text-[0.8rem] ${stopFilter === s.id ? 'opacity-70' : 'text-fog'}`}>{countByStop[s.id]}</span> : null}
            </Chip>
          ))}
        </div>
        {people.length > 0 && (
          <div className="no-scrollbar fade-x flex gap-2 overflow-x-auto px-4 py-0.5" role="group" aria-label={t('filterAllPeople')}>
            <Chip active={personFilter == null} onClick={() => setPersonFilter(null)}>
              {t('filterAllPeople')}
            </Chip>
            {people.map((p) => (
              <Chip key={p.id} active={personFilter === p.id} onClick={() => setPersonFilter(personFilter === p.id ? null : p.id)} avatar>
                <Avatar profile={p} size={30} ring={personFilter === p.id} />
                {p.display_name}
              </Chip>
            ))}
          </div>
        )}
      </div>

      {/* gallery */}
      {photos.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 px-6 py-10 text-center">
          <span
            className="flex h-16 w-16 items-center justify-center rounded-full text-gold-200 ring-1 ring-gold-400/40"
            style={{ background: 'radial-gradient(circle at 30% 25%, rgba(240,196,96,.35), rgba(240,196,96,.06) 70%)', boxShadow: '0 10px 30px -10px rgba(240,196,96,.5)' }}
          >
            <Camera size={30} />
          </span>
          <p className="font-display text-[1.3rem] leading-snug text-snow/90">{t('noPhotos')}</p>
        </div>
      ) : (
        <div className="grid grid-flow-dense grid-cols-3 gap-1.5" data-testid="photo-grid">
          {photos.map((p, i) => (
            <PhotoTile key={p.id} photo={p} hero={i === 0 && photos.length >= 3} onClick={() => setViewer(i)} />
          ))}
        </div>
      )}

      {viewer != null && <PhotoViewer photos={photos} index={viewer} onIndex={setViewer} onClose={() => setViewer(null)} />}
    </section>
  )
}

function Chip({ active, onClick, avatar = false, children }: { active: boolean; onClick: () => void; avatar?: boolean; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={active} className={`chip shrink-0 ${avatar ? '!pl-1.5' : ''} ${active ? 'chip-on !text-night-950' : ''}`}>
      {children}
    </button>
  )
}

function UploadStatus() {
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
  const showFail = failing.length > 0 && !uploading
  return (
    <div
      className={`flex animate-fade-in items-center gap-3 rounded-2xl border px-3 py-2.5 ${showFail ? 'border-berry-400/30 bg-berry-700/20' : 'border-gold-400/20 bg-white/[0.04]'}`}
      data-testid="upload-status"
      aria-live="polite"
    >
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${showFail ? 'bg-berry-500/20 text-berry-300' : 'bg-gold-400/12 text-gold-300'}`}>
        {uploading ? <Spinner size={22} /> : <CloudUpload size={20} />}
      </span>
      <div className="min-w-0 flex-1 leading-tight">
        <div className="tnum text-[0.98rem] font-semibold">{t('uploadQueue', { n: items.length })}</div>
        <div className={`tnum mt-0.5 text-[0.82rem] ${showFail ? 'text-berry-300' : 'text-mist'}`}>{showFail ? t('uploadFailedRetry', { s: nextRetry }) : t('uploading')}</div>
      </div>
      {failing.length > 0 && (
        <button className="btn-gold !min-h-11 shrink-0 !rounded-full !px-4 !text-[0.9rem]" onClick={retryNow}>
          <RotateCw size={16} strokeWidth={2.4} /> {t('uploadRetryNow')}
        </button>
      )}
    </div>
  )
}
