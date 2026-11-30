import { useEffect, useState } from 'react'
import { backend } from '../lib/backend'
import type { Photo } from '../lib/backend/types'

const cache = new Map<string, { url: string; at: number }>()
const TTL = 50 * 60_000 // signed URLs live 60 min

/** cached displayable URL for a photo (signed URL / object URL / local preview) */
export async function getPhotoUrl(p: Photo): Promise<string> {
  const hit = cache.get(p.id)
  if (hit && Date.now() - hit.at < TTL) return hit.url
  const url = await backend.photoUrl(p)
  cache.set(p.id, { url, at: Date.now() })
  return url
}
/** let the upload queue register a local preview (object URL) before the upload finishes */
export function primePhotoUrl(id: string, url: string) {
  cache.set(id, { url, at: Date.now() })
}

export function usePhotoUrl(p: Photo | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(() => (p ? (cache.get(p.id)?.url ?? null) : null))
  useEffect(() => {
    if (!p) return
    let alive = true
    getPhotoUrl(p).then((u) => alive && setUrl(u)).catch(() => {})
    return () => {
      alive = false
    }
  }, [p?.id, p?.storage_path])
  return url
}
