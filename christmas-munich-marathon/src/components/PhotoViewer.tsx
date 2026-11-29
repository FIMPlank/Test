import { useEffect, useRef, useState } from 'react'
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
  const start = useRef<{ x: number; y: number } | null>(null)
  const [busy, setBusy] = useState(false)

  const go = (d: number) => {
    const n = index + d
    if (n >= 0 && n < photos.length) onIndex(n)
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

  return (
    <div className="fixed inset-0 z-[1800] flex flex-col bg-black" data-testid="photo-viewer" role="dialog" aria-modal="true">
      <div className="flex items-center gap-3 px-3 pb-2" style={{ paddingTop: 'calc(var(--safe-top) + 8px)' }}>
        <div className="flex-1 text-base font-bold text-white/80">
          {index + 1} / {photos.length}
        </div>
        <button className="btn-ghost !min-h-14 !px-5 text-2xl" onClick={onClose} aria-label={t('close')}>
          ✕
        </button>
      </div>

      <div
        className="relative flex min-h-0 flex-1 touch-pan-y select-none items-center justify-center overflow-hidden"
        onPointerDown={(e) => (start.current = { x: e.clientX, y: e.clientY })}
        onPointerMove={(e) => start.current && setDx(e.clientX - start.current.x)}
        onPointerUp={(e) => {
          if (!start.current) return
          const d = e.clientX - start.current.x
          const dy = e.clientY - start.current.y
          start.current = null
          setDx(0)
          if (Math.abs(d) > 60 && Math.abs(d) > Math.abs(dy)) go(d < 0 ? 1 : -1)
        }}
        onPointerCancel={() => {
          start.current = null
          setDx(0)
        }}
      >
        {url ? (
          <img src={url} alt={photo.caption ?? ''} draggable={false} className="max-h-full max-w-full object-contain" style={{ transform: `translateX(${dx}px)`, transition: dx ? 'none' : 'transform 0.2s' }} />
        ) : (
          <div className="text-white/60">{t('loading')}</div>
        )}
        {index > 0 && (
          <button className="absolute left-2 top-1/2 hidden h-16 w-16 -translate-y-1/2 rounded-full bg-black/50 text-3xl text-white sm:block" onClick={() => go(-1)} aria-label="‹">
            ‹
          </button>
        )}
        {index < photos.length - 1 && (
          <button className="absolute right-2 top-1/2 hidden h-16 w-16 -translate-y-1/2 rounded-full bg-black/50 text-3xl text-white sm:block" onClick={() => go(1)} aria-label="›">
            ›
          </button>
        )}
      </div>

      <div className="space-y-3 bg-night-950/95 px-4 pt-3" style={{ paddingBottom: 'calc(var(--safe-bottom) + 12px)' }}>
        {photo.caption && <div className="text-lg font-semibold">{photo.caption}</div>}
        <div className="flex items-center gap-3 text-base text-white/80">
          {author && <Avatar profile={author} size={36} />}
          <div className="min-w-0 flex-1">
            <div className="truncate font-bold text-snow">{author ? t('photoBy', { name: author.display_name }) : ''}</div>
            <div className="truncate">
              {stop ? `${stop.order}. ${stop.name} · ` : ''}
              {pending ? t('uploading') : ago(photo.created_at)}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <button className="btn-gold" onClick={download} disabled={busy} data-testid="photo-download">
            ⬇️ {t('download')}
          </button>
          <button className="btn-ghost" onClick={share} disabled={busy}>
            📤 {t('share')}
          </button>
          {me?.id === photo.user_id && !pending ? (
            <button className="btn-ghost !border-berry-400 text-berry-400" onClick={remove} disabled={busy}>
              🗑️ {t('deletePhoto')}
            </button>
          ) : (
            <span />
          )}
        </div>
      </div>
    </div>
  )
}
