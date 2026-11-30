import { useMemo } from 'react'
import L from 'leaflet'
import { Circle, Marker } from 'react-leaflet'
import { useApp } from '../../store/appStore'

/** Apple-style blue dot with pulsing halo + subtle accuracy circle */
export function MyPositionMarker() {
  const pos = useApp((s) => s.myPosition)
  const icon = useMemo(
    () =>
      L.divIcon({
        html: '<div class="cmm-me" data-testid="my-position"><span class="cmm-me-halo"></span><span class="cmm-me-dot"></span></div>',
        className: '',
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      }),
    [],
  )
  if (!pos) return null
  return (
    <>
      <Circle
        center={[pos.lat, pos.lng]}
        radius={Math.min(pos.accuracy, 300)}
        pathOptions={{ color: '#0a84ff', weight: 1, opacity: 0.45, fillColor: '#0a84ff', fillOpacity: 0.1 }}
        interactive={false}
      />
      <Marker position={[pos.lat, pos.lng]} icon={icon} zIndexOffset={900} interactive={false} keyboard={false} />
    </>
  )
}
