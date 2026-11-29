import { useMemo } from 'react'
import L from 'leaflet'
import { Marker } from 'react-leaflet'
import type { Stop } from '../../lib/backend/types'
import type { StopStatus } from '../../store/appStore'
import { esc, ICON_CHECK, ICON_FLAG } from './icons'

/** Glossy numbered badge. done = pine ✓ · current = gold, breathing halo + name label · upcoming = midnight glass. */
export function StopMarker({ stop, status, isFinish, onSelect, compact = false }: { stop: Stop; status: StopStatus; isFinish: boolean; onSelect: (id: number) => void; compact?: boolean }) {
  const icon = useMemo(() => {
    // compact (zoomed out): smaller badges, no name label → the dense Altstadt cluster stays readable
    const size = status === 'current' ? (compact ? 40 : 46) : compact ? 30 : 36
    const content = status === 'done' ? ICON_CHECK(compact ? 15 : 18) : isFinish ? ICON_FLAG(status === 'current' ? 22 : 18) : String(stop.order)
    const html = `<div data-testid="stop-marker-${stop.id}" aria-label="${esc(stop.name)}" class="cmm-stop cmm-stop--${status}${compact ? ' cmm-stop--compact' : ''}">
      ${status === 'current' ? '<span class="cmm-stop-halo"></span>' : ''}
      <span class="cmm-stop-badge">${content}</span>
      ${status === 'current' && !compact ? `<span class="cmm-stop-label">${esc(stop.name)}</span>` : ''}
    </div>`
    return L.divIcon({ html, className: '', iconSize: [size, size], iconAnchor: [size / 2, size / 2] })
  }, [status, isFinish, stop.id, stop.order, stop.name, compact])

  return (
    <Marker
      position={[stop.lat, stop.lng]}
      icon={icon}
      zIndexOffset={status === 'current' ? 600 : status === 'upcoming' ? 100 : 0}
      eventHandlers={{ click: () => onSelect(stop.id) }}
      keyboard
      title={stop.name}
    />
  )
}
