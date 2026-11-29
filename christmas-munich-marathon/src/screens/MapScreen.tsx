import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import { MapContainer, TileLayer } from 'react-leaflet'
import '../components/map/map.css'
import { useApp, stopStatuses } from '../store/appStore'
import { useAgo, useT } from '../i18n'
import { fetchWalkingRoute, type LatLng } from '../lib/route'
import { distanceM, formatDistance } from '../lib/geo'
import { StopMarker } from '../components/map/StopMarker'
import { PersonMarker } from '../components/map/PersonMarker'
import { MyPositionMarker } from '../components/map/MyPositionMarker'
import { RouteLine } from '../components/map/RouteLine'
import { NavChooser } from '../components/map/NavChooser'
import { StopSheet } from '../components/StopSheet'
import { RegroupButton } from '../components/RegroupButton'
import type { Stop } from '../lib/backend/types'

const MUNICH: LatLng = [48.1372, 11.5795]
/** keep markers clear of the floating controls (right column, bottom card) */
const FIT_PADDING = { paddingTopLeft: [30, 40] as L.PointTuple, paddingBottomRight: [90, 210] as L.PointTuple }

export function MapScreen() {
  const t = useT()
  const ago = useAgo()
  const stops = useApp((s) => s.stops)
  const checklist = useApp((s) => s.checklist)
  const me = useApp((s) => s.me)
  const profiles = useApp((s) => s.profiles)
  const locations = useApp((s) => s.locations)
  const myPos = useApp((s) => s.myPosition)
  const mapFocus = useApp((s) => s.mapFocus)
  const tab = useApp((s) => s.tab)
  const selectStop = useApp((s) => s.selectStop)
  const toast = useApp((s) => s.toast)

  const [map, setMap] = useState<L.Map | null>(null)
  const [route, setRoute] = useState<{ points: LatLng[]; fallback: boolean }>({ points: [], fallback: false })
  const [navStop, setNavStop] = useState<Stop | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const fitted = useRef(false)

  // tick for "vor 2 Min." labels + stale fading
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])

  const sortedStops = useMemo(() => [...stops].sort((a, b) => a.order - b.order), [stops])
  const status = useMemo(() => stopStatuses(sortedStops, checklist, me?.id), [sortedStops, checklist, me?.id])
  const finishId = sortedStops[sortedStops.length - 1]?.id
  const nextStop = sortedStops.find((s) => status[s.id] === 'current') ?? null

  // route: fetch once per stop set
  const stopsKey = sortedStops.map((s) => `${s.lat},${s.lng}`).join(';')
  useEffect(() => {
    let alive = true
    setRoute({ points: sortedStops.map((s) => [s.lat, s.lng]), fallback: true })
    fetchWalkingRoute(sortedStops).then((r) => alive && setRoute(r))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopsKey])

  // initial fit to all stops
  useEffect(() => {
    if (!map || fitted.current || !sortedStops.length) return
    fitted.current = true
    map.fitBounds(L.latLngBounds(sortedStops.map((s) => [s.lat, s.lng] as LatLng)), FIT_PADDING)
  }, [map, sortedStops])

  // external focus requests (regroup "show", lists)
  useEffect(() => {
    if (!map || !mapFocus) return
    map.flyTo([mapFocus.lat, mapFocus.lng], mapFocus.zoom ?? 17, { duration: 0.8 })
  }, [map, mapFocus])

  // map lives in a hidden container while other tabs are open → fix size when it reappears
  useEffect(() => {
    if (map && tab === 'map') setTimeout(() => map.invalidateSize(), 50)
  }, [map, tab])

  const people = useMemo(
    () =>
      Object.values(locations)
        .filter((l) => profiles[l.user_id])
        .filter((l) => !(l.user_id === me?.id && myPos)) // I'm the blue dot when I have a live fix
        .map((l) => ({ loc: l, profile: profiles[l.user_id]! })),
    [locations, profiles, me?.id, myPos],
  )

  function centerOnMe() {
    if (!map) return
    const mine = myPos ?? (me ? locations[me.id] : undefined)
    if (!mine) return toast(t('noPosition'), 'info')
    map.flyTo([mine.lat, mine.lng], Math.max(map.getZoom(), 17), { duration: 0.7 })
  }

  function showEveryone() {
    if (!map) return
    const pts: LatLng[] = sortedStops.map((s) => [s.lat, s.lng])
    for (const l of Object.values(locations)) pts.push([l.lat, l.lng])
    if (myPos) pts.push([myPos.lat, myPos.lng])
    if (pts.length) map.flyToBounds(L.latLngBounds(pts), { ...FIT_PADDING, duration: 0.7 })
  }

  return (
    <div className="absolute inset-0" data-testid="map">
      <MapContainer ref={setMap} center={MUNICH} zoom={14} zoomControl={false} className="h-full w-full" attributionControl>
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          className="map-tiles-dark"
          maxZoom={19}
        />
        <RouteLine points={route.points} />
        {sortedStops.map((s) => (
          <StopMarker key={s.id} stop={s} status={status[s.id] ?? 'upcoming'} isFinish={s.id === finishId} onSelect={selectStop} />
        ))}
        {people.map(({ loc, profile }) => (
          <PersonMarker key={loc.user_id} loc={loc} profile={profile} now={now} agoLabel={ago(loc.updated_at, now)} isMe={profile.id === me?.id} />
        ))}
        <MyPositionMarker />
      </MapContainer>

      {/* right column controls */}
      <div className="pointer-events-none absolute right-3 top-3 z-[900] flex flex-col gap-3">
        <MapButton testId="btn-center-me" icon="🎯" label={t('centerOnMe')} onClick={centerOnMe} />
        <MapButton testId="btn-show-all" icon="👥" label={t('showEveryone')} onClick={showEveryone} />
      </div>

      {route.fallback && route.points.length > 1 && (
        <div className="pointer-events-none absolute left-3 top-3 z-[900] rounded-full bg-night-950/80 px-3 py-1 text-xs text-white/70">{t('routeFallback')}</div>
      )}

      {/* bottom: regroup + next stop card */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[900] flex flex-col gap-3 p-3">
        <div className="pointer-events-auto self-start">
          <RegroupButton />
        </div>
        <div className="card pointer-events-auto flex items-center gap-3 !p-3">
          {nextStop ? (
            <>
              <button className="min-w-0 flex-1 text-left" onClick={() => selectStop(nextStop.id)} data-testid="next-stop">
                <div className="text-sm font-semibold uppercase tracking-wide text-gold-300">
                  {t('nextStop')} · {nextStop.id === finishId ? `🏁 ${t('finish')}` : `#${nextStop.order}`}
                </div>
                <div className="truncate text-xl font-bold">{nextStop.name}</div>
                {myPos && <div className="text-base text-white/75">{t('distanceAway', { d: formatDistance(distanceM(myPos, nextStop)) })}</div>}
              </button>
              <button className="btn-gold !min-h-16 shrink-0 !px-4 text-xl" onClick={() => setNavStop(nextStop)} data-testid="btn-navigate">
                🧭 <span className="max-[359px]:hidden">{t('navigateNext')}</span>
              </button>
            </>
          ) : (
            <div className="flex-1 py-2 text-center font-display text-2xl text-gold-400">{t('tourDone')}</div>
          )}
        </div>
      </div>

      <StopSheet />
      {navStop && <NavChooser stop={navStop} onClose={() => setNavStop(null)} />}
    </div>
  )
}

function MapButton({ icon, label, onClick, testId }: { icon: string; label: string; onClick: () => void; testId: string }) {
  return (
    <button
      onClick={onClick}
      data-testid={testId}
      aria-label={label}
      className="pointer-events-auto flex h-[68px] w-[68px] flex-col items-center justify-center rounded-2xl border-2 border-white/25 bg-night-900/90 text-xs font-bold shadow-xl backdrop-blur active:scale-95"
    >
      <span className="text-2xl leading-none">{icon}</span>
      <span className="mt-1 leading-none">{label}</span>
    </button>
  )
}
