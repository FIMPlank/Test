import { useMemo } from 'react'
import L from 'leaflet'
import { Marker } from 'react-leaflet'
import type { LocationRow, Profile } from '../../lib/backend/types'
import { config } from '../../config'
import { esc, ICON_SIREN } from './icons'

export const REGROUP_WINDOW_MS = 10 * 60_000

/** Avatar pin with a glass name pill ("vor 2 Min."); faded when stale, wine pulse + siren badge when lost. */
export function PersonMarker({ profile, loc, now, agoLabel, isMe = false }: { profile: Profile; loc: LocationRow; now: number; agoLabel: string; isMe?: boolean }) {
  const stale = now - new Date(loc.updated_at).getTime() > config.staleAfterMs
  const lost = !!loc.regroup_at && now - new Date(loc.regroup_at).getTime() < REGROUP_WINDOW_MS
  const icon = useMemo(() => {
    const size = 42
    const c = esc(profile.color)
    const bg = `radial-gradient(120% 120% at 30% 20%, color-mix(in srgb, ${c} 55%, white) 0%, ${c} 45%, color-mix(in srgb, ${c} 70%, black) 100%)`
    const html = `<div class="cmm-person${stale ? ' cmm-stale' : ''}${lost ? ' cmm-lost' : ''}${isMe ? ' cmm-person--me' : ''}" data-testid="person-marker-${esc(profile.id)}">
      ${lost ? '<span class="cmm-lost-ring"></span><span class="cmm-lost-ring cmm-lost-ring--2"></span><span class="cmm-person-sos">' + ICON_SIREN(13) + '</span>' : ''}
      <span class="cmm-person-avatar" style="background:${bg}">${esc(profile.emoji)}</span>
      <span class="cmm-person-label">${esc(profile.display_name)}<small>${esc(agoLabel)}</small></span>
    </div>`
    return L.divIcon({ html, className: '', iconSize: [size, size], iconAnchor: [size / 2, size + 6] })
  }, [profile.id, profile.color, profile.emoji, profile.display_name, stale, lost, agoLabel, isMe])

  return <Marker position={[loc.lat, loc.lng]} icon={icon} zIndexOffset={lost ? 2000 : stale ? 50 : 1000} interactive={false} keyboard={false} />
}
