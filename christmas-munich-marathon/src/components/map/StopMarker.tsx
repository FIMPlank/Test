import { useMemo } from 'react'
import L from 'leaflet'
import { Marker } from 'react-leaflet'
import type { Stop } from '../../lib/backend/types'
import type { StopStatus } from '../../store/appStore'
import { esc } from './icons'

const STYLE: Record<StopStatus, { bg: string; fg: string; border: string }> = {
  done: { bg: '#2bb673', fg: '#ffffff', border: '#ffffff' },
  current: { bg: '#ffd45c', fg: '#050b1a', border: '#ffffff' },
  upcoming: { bg: '#12214a', fg: '#ffffff', border: '#ffffff' },
}

export function StopMarker({ stop, status, isFinish, onSelect }: { stop: Stop; status: StopStatus; isFinish: boolean; onSelect: (id: number) => void }) {
  const icon = useMemo(() => {
    const st = STYLE[status]
    const size = status === 'current' ? 54 : 46
    const label = status === 'done' ? '✓' : isFinish ? '🏁' : String(stop.order)
    const pulse = status === 'current' ? '<span class="cmm-pulse"></span>' : ''
    const html = `<div data-testid="stop-marker-${stop.id}" aria-label="${esc(stop.name)}" class="cmm-stop" style="width:${size}px;height:${size}px;">
      ${pulse}
      <span class="cmm-stop-dot" style="background:${st.bg};color:${st.fg};border-color:${st.border};font-size:${isFinish && status !== 'done' ? 24 : 22}px">${label}</span>
    </div>`
    return L.divIcon({ html, className: '', iconSize: [size, size], iconAnchor: [size / 2, size / 2] })
  }, [status, isFinish, stop.id, stop.order, stop.name])

  return (
    <Marker
      position={[stop.lat, stop.lng]}
      icon={icon}
      zIndexOffset={status === 'current' ? 500 : 0}
      eventHandlers={{ click: () => onSelect(stop.id) }}
      keyboard
      title={stop.name}
    />
  )
}
