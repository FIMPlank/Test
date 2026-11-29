import { useMemo } from 'react'
import L from 'leaflet'
import { Marker } from 'react-leaflet'
import type { LocationRow, Profile } from '../../lib/backend/types'
import { config } from '../../config'
import { esc } from './icons'

export const REGROUP_WINDOW_MS = 10 * 60_000

export function PersonMarker({ profile, loc, now, agoLabel, isMe = false }: { profile: Profile; loc: LocationRow; now: number; agoLabel: string; isMe?: boolean }) {
  const stale = now - new Date(loc.updated_at).getTime() > config.staleAfterMs
  const lost = !!loc.regroup_at && now - new Date(loc.regroup_at).getTime() < REGROUP_WINDOW_MS
  const icon = useMemo(() => {
    const size = 46
    const html = `<div class="cmm-person${stale ? ' cmm-stale' : ''}${lost ? ' cmm-lost' : ''}" data-testid="person-marker-${esc(profile.id)}">
      ${lost ? '<span class="cmm-lost-ring"></span>' : ''}
      <span class="cmm-person-avatar" style="background:${esc(profile.color)};width:${size}px;height:${size}px">${esc(profile.emoji)}</span>
      <span class="cmm-person-label">${lost ? '🆘 ' : ''}${esc(isMe ? `${profile.display_name} (★)` : profile.display_name)}<small>${esc(agoLabel)}</small></span>
    </div>`
    return L.divIcon({ html, className: '', iconSize: [size, size], iconAnchor: [size / 2, size / 2] })
  }, [profile.id, profile.color, profile.emoji, profile.display_name, stale, lost, agoLabel, isMe])

  return <Marker position={[loc.lat, loc.lng]} icon={icon} zIndexOffset={lost ? 1000 : stale ? -100 : 200} interactive={false} keyboard={false} />
}
