import { Polyline } from 'react-leaflet'
import type { LatLng } from '../../lib/route'

export function RouteLine({ points }: { points: LatLng[] }) {
  if (points.length < 2) return null
  return (
    <>
      <Polyline positions={points} pathOptions={{ color: '#050b1a', weight: 9, opacity: 0.75, lineCap: 'round', lineJoin: 'round' }} interactive={false} />
      <Polyline positions={points} pathOptions={{ color: '#ffd45c', weight: 5, opacity: 0.95, dashArray: '10 10', lineCap: 'round', lineJoin: 'round' }} interactive={false} />
    </>
  )
}
