import { useMemo } from 'react'
import L from 'leaflet'
import { Circle, Marker } from 'react-leaflet'
import { useApp } from '../../store/appStore'

export function MyPositionMarker() {
  const pos = useApp((s) => s.myPosition)
  const icon = useMemo(
    () => L.divIcon({ html: '<div class="cmm-me" data-testid="my-position"><span></span></div>', className: '', iconSize: [28, 28], iconAnchor: [14, 14] }),
    [],
  )
  if (!pos) return null
  return (
    <>
      <Circle center={[pos.lat, pos.lng]} radius={Math.min(pos.accuracy, 300)} pathOptions={{ color: '#3a86ff', weight: 1, fillColor: '#3a86ff', fillOpacity: 0.15 }} interactive={false} />
      <Marker position={[pos.lat, pos.lng]} icon={icon} zIndexOffset={900} interactive={false} keyboard={false} />
    </>
  )
}
