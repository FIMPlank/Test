import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, Download, MapPin, Share2, Trash2, X } from 'lucide-react'
import { useAgo, useT } from '../i18n'
import { useApp } from '../store/appStore'
import { backend } from '../lib/backend'
import type { Photo } from '../lib/backend/types'
import { getPhotoUrl, usePhotoUrl } from '../hooks/usePhotoUrl'
import { isPendingPhoto } from '../lib/uploadQueue'
import { Avatar } from './Avatar'

async function photoFile(p: Photo): Promise<File> {
  const url = await getPhotoUrl(p)
  const blob = await (await fetch(url)).blob()
  const d = new Date(p.created_at)
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`
  return new File([blob], `xmas-munich-${stamp}-${p.id.slice(0, 6)}.jpg`, { type: blob.type || 'image/jpeg' })
}

const isIOS = typeof navigator !== 'undefined' && /iP(hone|ad|od)/.test(navigator.userAgent)

/** full-screen swipe viewer */
export function PhotoViewer({ photos, index, onIndex, onClose }: { photos: Photo[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const t = useT()
  const ago = useAgo()
  const me = useApp((s) => s.me)
  const profiles = useApp((s) => s.profiles)
  const stops = useApp((s) => s.stops)
  const removePhotoLocal = useApp((s) => s.removePhotoLocal)
  const toast = useApp((s) => s.toast)
  const photo = photos[index]
  const url = usePhotoUrl(photo)
  const [dx, setDx] = useState(0)
  const [anim, setAnim] = useState(false)
  const start = useRef<{ x: number; y: number } | null>(null)
  const [busy, setBusy] = useState(false)

  /** slide current photo out, then switch (new one fades/slides in via key) */
  const go = (d: number) => {
    const n = index + d
    if (n < 0 || n >= photos.length) {
      setAnim(true)
      setDx(0)
      return
    }
    setAnim(true)
    setDx(d > 0 ? -window.innerWidth : window.innerWidth)
    window.setTimeout(() => {
      setAnim(false)
      setDx(0)
      onIndex(n)
    }, 180)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    if (!photo) onClose()
  }, [photo, onClose])
  if (!photo) return null

  const author = profiles[photo.user_id]
  const stop = stops.find((s) => s.id === photo.stop_id)
  const pending = isPendingPhoto(photo)
  const canShareFiles = typeof navigator !== 'undefined' && 'share' in navigator && 'canShare' in navigator

  const download = async () => {
    setBusy(true)
    try {
      const file = await photoFile(photo)
      if (isIOS && canShareFiles && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file] })
      } else {
        const a = document.createElement('a')
        const href = URL.createObjectURL(file)
        a.href = href
        a.download = file.name
        document.body.appendChild(a)
        a.click()
        a.remove()
        setTimeout(() => URL.revokeObjectURL(href), 10_000)
      }
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') toast(t('error', { msg: String((e as Error)?.message ?? e) }), 'error')
    } finally {
      setBusy(false)
    }
  }

  const share = async () => {
    setBusy(true)
    try {
      const file = await photoFile(photo)
      if (canShareFiles && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], text: photo.caption ?? undefined })
      else await download()
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') toast(t('error', { msg: String((e as Error)?.message ?? e) }), 'error')
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!confirm(t('confirmDeletePhoto'))) return
    setBusy(true)
    try {
      await backend.deletePhoto(photo)
      removePhotoLocal(photo.id)
    } catch (e) {
      toast(t('error', { msg: String((e as Error)?.message ?? e) }), 'error')
    } finally {
      setBusy(false)
    }
  }

  const mine = me?.id === photo.user_id && !pending

  // portal: <main> is its own stacking context (z-[2]) under the floating header/dock
  return createPortal(
    <div className="fixed inset-0 z-[1800] flex animate-fade-in flex-col overflow-hidden bg-black" data-testid="photo-viewer" role="dialog" aria-modal="true">
      {/* ambient blurred backdrop of the current photo */}
      {url && <img src={url} alt="" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover opacity-45 blur-3xl saturate-150" />}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/60 via-black/20 to-black/80" />

      {/* top bar */}
      <div className="relative z-10 flex items-center gap-3 px-3" style={{ paddingTop: 'calc(var(--safe-top) + 10px)' }}>
        <div className="glass-strong tnum flex h-11 items-center rounded-full px-4 text-[0.95rem] font-semibold">
          <span className="text-gold-300">{index + 1}</span>
          <span className="mx-1.5 text-fog">/</span>
          <span className="text-mist">{photos.length}</span>
        </div>
        <div className="flex-1" />
        <button className="icon-btn glass-strong" onClick={onClose} aria-label={t('close')}>
          <X size={24} strokeWidth={2.2} />
        </button>
      </div>

      {/* stage */}
      <div
        className="relative z-10 flex min-h-0 flex-1 touch-pan-y select-none items-center justify-center overflow-hidden px-2 py-3"
        onPointerDown={(e) => {
          start.current = { x: e.clientX, y: e.clientY }
          setAnim(false)
        }}
        onPointerMove={(e) => start.current && setDx(e.clientX - start.current.x)}
        onPointerUp={(e) => {
          if (!start.current) return
          const d = e.clientX - start.current.x
          const dy = e.clientY - start.current.y
          start.current = null
          if (Math.abs(d) > 60 && Math.abs(d) > Math.abs(dy)) go(d < 0 ? 1 : -1)
          else {
            setAnim(true)
            setDx(0)
          }
        }}
        onPointerCancel={() => {
          start.current = null
          setAnim(true)
          setDx(0)
        }}
      >
        {url ? (
          <img
            key={photo.id}
            src={url}
            alt={photo.caption ?? ''}
            draggable={false}
            className="max-h-full max-w-full animate-fade-in rounded-2xl object-contain shadow-[0_30px_80px_-20px_rgba(0,0,0,.9)]"
            style={{
              transform: `translateX(${dx}px) rotate(${dx / 60}deg)`,
              opacity: 1 - Math.min(0.5, Math.abs(dx) / 900),
              transition: anim ? 'transform 220ms cubic-bezier(0.16,1,0.3,1), opacity 220ms' : 'none',
            }}
          />
        ) : (
          <div className="text-mist">{t('loading')}</div>
        )}
        {index > 0 && (
          <button className="icon-btn glass-strong absolute left-3 top-1/2 hidden -translate-y-1/2 sm:inline-flex" onClick={() => go(-1)} aria-label="‹">
            <ChevronLeft size={26} />
          </button>
        )}
        {index < photos.length - 1 && (
          <button className="icon-btn glass-strong absolute right-3 top-1/2 hidden -translate-y-1/2 sm:inline-flex" onClick={() => go(1)} aria-label="›">
            <ChevronRight size={26} />
          </button>
        )}
      </div>

      {/* info + actions */}
      <div className="relative z-10 px-3" style={{ paddingBottom: 'calc(var(--safe-bottom) + 12px)' }}>
        <div className="glass-strong space-y-3.5 rounded-[1.6rem] p-4">
          <div className="flex items-center gap-3">
            {author && <Avatar profile={author} size={44} />}
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-[1.05rem] font-semibold text-snow">{author?.display_name ?? ''}</div>
              <div className="mt-1 flex min-w-0 items-center gap-2 text-[0.85rem] text-mist">
                {stop && (
                  <span className="inline-flex min-w-0 items-center gap-1 rounded-full bg-gold-400/12 px-2 py-0.5 font-semibold text-gold-200 ring-1 ring-gold-400/25">
                    <MapPin size={12} className="shrink-0" />
                    <span className="truncate">
                      {stop.order} · {stop.name}
                    </span>
                  </span>
                )}
                <span className="shrink-0">{pending ? t('uploading') : ago(photo.created_at)}</span>
              </div>
            </div>
          </div>
          {photo.caption && <p className="font-display text-[1.2rem] italic leading-snug text-snow/95">“{photo.caption}”</p>}
          <div className={`grid gap-2 ${mine ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <button className="btn-gold !min-h-14 !px-2" onClick={download} disabled={busy} data-testid="photo-download">
              <Download size={20} strokeWidth={2.3} /> {t('download')}
            </button>
            <button className="btn-ghost !min-h-14 !px-2" onClick={share} disabled={busy}>
              <Share2 size={20} /> {t('share')}
            </button>
            {mine && (
              <button className="btn-ghost !min-h-14 !border-berry-400/40 !px-2 !text-berry-300" onClick={remove} disabled={busy}>
                <Trash2 size={20} /> {t('deletePhoto')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
