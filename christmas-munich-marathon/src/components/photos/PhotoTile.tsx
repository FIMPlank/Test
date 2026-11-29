import { ImageIcon } from 'lucide-react'
import { useApp } from '../../store/appStore'
import { usePhotoUrl } from '../../hooks/usePhotoUrl'
import { isPendingPhoto } from '../../lib/uploadQueue'
import type { Photo } from '../../lib/backend/types'
import { Avatar } from '../Avatar'

/** One gallery tile: image, author badge, stop badge, frosted spinner while uploading. */
export function PhotoTile({ photo, onClick, hero = false }: { photo: Photo; onClick: () => void; hero?: boolean }) {
  const url = usePhotoUrl(photo)
  const author = useApp((s) => s.profiles[photo.user_id])
  const stop = useApp((s) => s.stops.find((x) => x.id === photo.stop_id))
  const pending = isPendingPhoto(photo)
  return (
    <button
      onClick={onClick}
      data-testid="photo-thumb"
      className={`pressable group relative block aspect-square overflow-hidden rounded-2xl bg-night-800 ring-1 ring-white/10 ${hero ? 'col-span-2 row-span-2' : ''}`}
    >
      {url ? (
        <img src={url} alt={photo.caption ?? ''} loading="lazy" decoding="async" className="h-full w-full animate-fade-in object-cover transition duration-500 group-active:scale-105" />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center text-fog">
          <ImageIcon size={hero ? 34 : 22} />
        </span>
      )}
      {/* legibility gradient */}
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/60 to-transparent" />
      {stop && (
        <span className="tnum absolute right-1.5 top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full border border-white/20 bg-night-950/55 px-1.5 text-[0.7rem] font-bold text-gold-200 backdrop-blur-md">
          {stop.order}
        </span>
      )}
      {author && (
        <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1.5">
          <Avatar profile={author} size={hero ? 30 : 22} />
          {hero && <span className="text-[0.85rem] font-semibold text-white drop-shadow">{author.display_name}</span>}
        </span>
      )}
      {hero && photo.caption && (
        <span className="pointer-events-none absolute inset-x-3 bottom-11 line-clamp-2 text-left font-display text-[1.05rem] italic leading-snug text-white drop-shadow-[0_1px_6px_rgba(0,0,0,.7)]">
          “{photo.caption}”
        </span>
      )}
      {pending && (
        <span className="absolute inset-0 flex items-center justify-center bg-night-950/35 backdrop-blur-[3px]">
          <Spinner size={hero ? 44 : 30} />
        </span>
      )}
    </button>
  )
}

/** circular gold spinner */
export function Spinner({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className="animate-spin" aria-hidden>
      <circle cx="12" cy="12" r="9.5" fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="2.5" />
      <path d="M12 2.5a9.5 9.5 0 0 1 9.5 9.5" fill="none" stroke="#f0c460" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}
