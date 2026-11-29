import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Flag, Footprints, LocateFixed, Navigation, Route, Users } from 'lucide-react'
import L from 'leaflet'
import { createPortal } from 'react-dom'
import { AttributionControl, MapContainer, TileLayer, useMapEvents } from 'react-leaflet'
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
const FIT_PADDING = { paddingTopLeft: [28, 120] as L.PointTuple, paddingBottomRight: [86, 300] as L.PointTuple }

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
  const [zoom, setZoom] = useState(14)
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

  const dist = nextStop && myPos ? distanceM(myPos, nextStop) : null

  return (
    <div className="cmm-map absolute inset-0" data-testid="map">
      <MapContainer ref={setMap} center={MUNICH} zoom={14} zoomControl={false} attributionControl={false} className="h-full w-full">
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          subdomains="abcd"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
          className="map-tiles-premium"
          detectRetina
          maxZoom={20}
        />
        <AttributionControl position="topleft" prefix={false} />
        <RouteLine points={route.points} stops={sortedStops} currentStopId={nextStop?.id ?? null} />
        {sortedStops.map((s) => (
          <StopMarker key={s.id} stop={s} status={status[s.id] ?? 'upcoming'} isFinish={s.id === finishId} onSelect={selectStop} compact={zoom < 15} />
        ))}
        {people.map(({ loc, profile }) => (
          <PersonMarker key={loc.user_id} loc={loc} profile={profile} now={now} agoLabel={ago(loc.updated_at, now)} isMe={profile.id === me?.id} />
        ))}
        <MyPositionMarker />
        <ZoomWatcher onZoom={setZoom} />
      </MapContainer>

      {/* soft vignette so floating chrome reads well over the map */}
      <div className="pointer-events-none absolute inset-0 z-[400] bg-[radial-gradient(130%_90%_at_50%_45%,transparent_55%,rgba(4,7,15,.55)_100%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[400] h-40 bg-gradient-to-b from-night-950/70 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[400] h-72 bg-gradient-to-t from-night-950/80 via-night-950/30 to-transparent" />

      {/* right column controls */}
      <div className="glass-strong absolute right-3 z-[900] flex flex-col gap-0.5 rounded-[1.4rem] p-1" style={{ top: 'calc(var(--chrome-top) + 8px)' }}>
        <MapButton testId="btn-center-me" icon={<LocateFixed size={22} strokeWidth={2.2} />} label={t('centerOnMe')} onClick={centerOnMe} />
        <div className="mx-3 h-px bg-white/10" />
        <MapButton testId="btn-show-all" icon={<Users size={22} strokeWidth={2.2} />} label={t('showEveryone')} onClick={showEveryone} />
      </div>

      {route.fallback && route.points.length > 1 && (
        <div
          className="pointer-events-none absolute left-3 z-[900] flex items-center gap-1.5 rounded-full border border-white/10 bg-night-950/70 px-2.5 py-1 text-[0.7rem] font-medium text-fog backdrop-blur-md"
          style={{ top: 'calc(var(--chrome-top) + 30px)' }}
        >
          <Route size={12} /> {t('routeFallback')}
        </div>
      )}

      {/* bottom: regroup + next stop card */}
      <div className="pointer-events-none absolute inset-x-0 z-[900] mx-auto flex max-w-xl flex-col gap-3 px-3" style={{ bottom: 'calc(var(--chrome-bottom) + 2px)' }}>
        <div className="pointer-events-auto self-start">
          <RegroupButton />
        </div>
        <div className="glass-strong pointer-events-auto rounded-[1.6rem] p-3.5 pt-3">
          {/* tour progress */}
          <div className="mb-3 flex gap-1" aria-hidden>
            {sortedStops.map((s) => (
              <span
                key={s.id}
                className={`h-1 flex-1 rounded-full transition-colors duration-500 ${
                  status[s.id] === 'done' ? 'bg-pine-400' : status[s.id] === 'current' ? 'bg-gold-400 shadow-[0_0_10px_rgba(240,196,96,.8)]' : 'bg-white/12'
                }`}
              />
            ))}
          </div>
          {nextStop ? (
            <div className="flex items-center gap-3">
              <button className="pressable min-w-0 flex-1 text-left" onClick={() => selectStop(nextStop.id)} data-testid="next-stop">
                <div className="eyebrow tnum flex items-center gap-1.5">
                  {nextStop.id === finishId && <Flag size={12} strokeWidth={2.6} />}
                  {t('nextStop')} · {nextStop.order}/{sortedStops.length}
                </div>
                <div className="mt-0.5 truncate font-display text-[1.4rem] font-semibold leading-tight">{nextStop.name}</div>
                <div className="tnum mt-0.5 flex items-center gap-1.5 truncate text-[0.88rem] text-mist">
                  {dist != null ? (
                    <>
                      <Footprints size={14} className="shrink-0 text-gold-300" />
                      {formatDistance(dist)} · {t('minutesShort', { n: Math.max(1, Math.round(dist / 80)) })}
                    </>
                  ) : (
                    <span className="truncate">{nextStop.subtitle}</span>
                  )}
                </div>
              </button>
              <button
                className="btn-gold !h-[60px] shrink-0 !rounded-[1.15rem] !px-4"
                onClick={() => {
                  navigator.vibrate?.(10)
                  setNavStop(nextStop)
                }}
                data-testid="btn-navigate"
                aria-label={t('navigateTo', { name: nextStop.name })}
              >
                <Navigation size={21} strokeWidth={2.4} />
                <span className="max-[369px]:hidden">{t('navigateNext')}</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2 py-2">
              <span className="font-display text-[1.5rem] font-semibold text-gold-gradient">{t('tourDone')}</span>
            </div>
          )}
        </div>
      </div>

      {/* sheets render on <body> so they sit above the floating header + dock */}
      {createPortal(
        <>
          <StopSheet />
          {navStop && <NavChooser stop={navStop} onClose={() => setNavStop(null)} />}
        </>,
        document.body,
      )}
    </div>
  )
}

function ZoomWatcher({ onZoom }: { onZoom: (z: number) => void }) {
  const map = useMapEvents({ zoomend: () => onZoom(map.getZoom()) })
  useEffect(() => onZoom(map.getZoom()), [map, onZoom])
  return null
}

function MapButton({ icon, label, onClick, testId }: { icon: ReactNode; label: string; onClick: () => void; testId: string }) {
  return (
    <button
      onClick={onClick}
      data-testid={testId}
      aria-label={label}
      className="flex h-[60px] w-[60px] flex-col items-center justify-center gap-1 rounded-[1.1rem] text-snow transition active:scale-90 active:bg-white/10"
    >
      <span className="text-gold-300">{icon}</span>
      <span className="max-w-[56px] truncate text-[0.62rem] font-semibold leading-none text-mist">{label}</span>
    </button>
  )
}
