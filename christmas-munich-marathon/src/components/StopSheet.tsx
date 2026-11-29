import { useMemo, useState } from 'react'
import { Camera, Check, Cookie, Footprints, MapPin, Navigation, Plus, Users, Wine, X } from 'lucide-react'
import { BottomSheet } from './BottomSheet'
import { Avatar } from './Avatar'
import { NavChooser } from './map/NavChooser'
import { useT } from '../i18n'
import { stopStatuses, useApp } from '../store/appStore'
import { distanceM, formatDistance } from '../lib/geo'
import { usePhotoUrl } from '../hooks/usePhotoUrl'
import type { Photo, Profile } from '../lib/backend/types'

export function StopSheet() {
  const t = useT()
  const stopId = useApp((s) => s.selectedStopId)
  const stops = useApp((s) => s.stops)
  const me = useApp((s) => s.me)
  const checklist = useApp((s) => s.checklist)
  const photos = useApp((s) => s.photos)
  const profiles = useApp((s) => s.profiles)
  const myPos = useApp((s) => s.myPosition)
  const selectStop = useApp((s) => s.selectStop)
  const toggleGluehwein = useApp((s) => s.toggleGluehwein)
  const checkIn = useApp((s) => s.checkIn)
  const addTreat = useApp((s) => s.addTreat)
  const removeEntry = useApp((s) => s.removeEntry)
  const setTab = useApp((s) => s.setTab)
  const [navOpen, setNavOpen] = useState(false)
  const [custom, setCustom] = useState('')

  const stop = stops.find((s) => s.id === stopId) ?? null
  const status = useMemo(() => stopStatuses(stops, checklist, me?.id), [stops, checklist, me?.id])

  const here = useMemo(() => Object.values(checklist).filter((c) => c.stop_id === stopId), [checklist, stopId])
  const mine = here.filter((c) => c.user_id === me?.id)
  const myGluehwein = mine.find((c) => c.kind === 'gluehwein')
  const myCheckin = mine.find((c) => c.kind === 'checkin')
  const myTreats = mine.filter((c) => c.kind === 'treat')
  const visitors = useMemo(() => {
    const ids = [...new Set(here.map((c) => c.user_id))]
    return ids.map((id) => profiles[id]).filter(Boolean) as Profile[]
  }, [here, profiles])
  const stopPhotos = useMemo(
    () => Object.values(photos).filter((p) => p.stop_id === stopId).sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [photos, stopId],
  )

  if (!stop) return null
  const st = status[stop.id]
  const isFinish = stop.order === Math.max(...stops.map((s) => s.order))
  const presets = t('treatPresets').split(',')
  const statusLabel = st === 'done' ? t('stopDone') : st === 'current' ? t('stopCurrent') : t('stopUpcoming')
  const statusTone = st === 'done' ? 'text-pine-300' : st === 'current' ? 'text-gold-300' : 'text-mist'
  const dist = myPos ? distanceM(myPos, stop) : null

  const toggle = () => {
    navigator.vibrate?.(12)
    toggleGluehwein(stop.id)
  }

  return (
    <>
      <BottomSheet
        open={!navOpen}
        onClose={() => selectStop(null)}
        testId="stop-sheet"
        eyebrow={
          <span className="flex items-center gap-2">
            <span>{isFinish ? t('finish') : t('stopNumber', { n: stop.order })}</span>
            <span className="h-1 w-1 rounded-full bg-gold-300/60" />
            <span className={statusTone}>{statusLabel}</span>
          </span>
        }
        title={<span className="block truncate">{stop.name}</span>}
      >
        <div className="flex flex-col gap-5 pb-2">
          {/* meta */}
          <div className="-mt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[0.95rem] text-mist">
            {stop.subtitle && (
              <span className="flex items-center gap-1.5">
                <MapPin size={16} className="text-gold-300" /> {stop.subtitle}
              </span>
            )}
            {dist != null && (
              <span className="tnum flex items-center gap-1.5">
                <Footprints size={16} className="text-gold-300" /> {formatDistance(dist)} · {t('minutesShort', { n: Math.max(1, Math.round(dist / 80)) })}
              </span>
            )}
          </div>

          {/* hero: Glühwein toggle */}
          <button
            data-testid="stop-gluehwein-toggle"
            aria-pressed={!!myGluehwein}
            onClick={toggle}
            className={`pressable relative flex min-h-[96px] w-full items-center gap-4 overflow-hidden rounded-[1.6rem] px-5 text-left ${
              myGluehwein ? 'text-[#04170d]' : 'glass ring-gold'
            }`}
            style={myGluehwein ? { background: 'var(--pine-gradient)', boxShadow: '0 1px 0 rgba(255,255,255,.4) inset, 0 18px 36px -16px rgba(47,181,116,.8)' } : undefined}
          >
            {!myGluehwein && <span className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-gold-400/10 blur-2xl" />}
            <span
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${myGluehwein ? 'bg-white/30' : 'text-night-950'}`}
              style={myGluehwein ? undefined : { background: 'var(--gold-gradient)', boxShadow: '0 10px 24px -10px rgba(224,169,58,.8)' }}
            >
              <Wine size={28} strokeWidth={2.2} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-[1.45rem] font-semibold leading-tight">{t('gluehwein')}</span>
              <span className={`block text-[0.88rem] ${myGluehwein ? 'text-[#063a22]' : 'text-mist'}`}>{t('gluehweinHint')}</span>
            </span>
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                myGluehwein ? 'animate-pop bg-white text-pine-600 shadow-lg' : 'border-2 border-dashed border-white/30'
              }`}
            >
              {myGluehwein && <Check size={24} strokeWidth={3.2} />}
            </span>
          </button>

          {/* check-in */}
          {myCheckin ? (
            <div className="flex items-center gap-3 rounded-2xl border border-pine-400/25 bg-pine-500/10 px-4 py-3 text-pine-300">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-pine-500/20">
                <MapPin size={18} strokeWidth={2.4} />
              </span>
              <span className="flex-1 font-semibold">{t('checkedIn')}</span>
              <Check size={20} strokeWidth={2.8} />
            </div>
          ) : (
            <button className="btn-ghost w-full" onClick={() => checkIn(stop.id)} data-testid="stop-checkin">
              <MapPin size={20} className="text-gold-300" /> {t('checkInManually')}
            </button>
          )}

          {/* treats */}
          <section>
            <SectionTitle icon={<Cookie size={18} />} label={t('treats')} />
            {myTreats.length > 0 && (
              <div className="mb-2.5 flex flex-wrap gap-2">
                {myTreats.map((c) => (
                  <button key={c.id} className="chip chip-on animate-pop" onClick={() => removeEntry(c.id)} aria-label={`${t('remove')}: ${c.label ?? ''}`}>
                    {c.label ?? t('treats')} <X size={15} strokeWidth={2.6} className="opacity-60" />
                  </button>
                ))}
              </div>
            )}
            <div className="no-scrollbar fade-x -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
              {presets.map((p) => (
                <button key={p} className="chip shrink-0" onClick={() => addTreat(p, stop.id)}>
                  <Plus size={15} strokeWidth={2.6} className="text-gold-300" /> {p}
                </button>
              ))}
            </div>
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (!custom.trim()) return
                addTreat(custom, stop.id)
                setCustom('')
              }}
            >
              <input className="input flex-1" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder={t('treatLabelPlaceholder')} maxLength={40} enterKeyHint="done" />
              <button className="btn-gold !px-5" type="submit" disabled={!custom.trim()} aria-label={t('add')}>
                <Plus size={22} strokeWidth={2.6} />
              </button>
            </form>
          </section>

          {/* who was here */}
          {visitors.length > 0 && (
            <section>
              <SectionTitle icon={<Users size={18} />} label={t('whoWasHere')} />
              <div className="flex items-center gap-3">
                <div className="flex -space-x-3">
                  {visitors.slice(0, 6).map((p) => (
                    <Avatar key={p.id} profile={p} size={44} ring={p.id === me?.id} />
                  ))}
                </div>
                <span className="min-w-0 flex-1 truncate text-[0.92rem] text-mist">
                  {visitors.map((p) => (p.id === me?.id ? t('you') : p.display_name)).join(', ')}
                </span>
              </div>
            </section>
          )}

          {/* photos */}
          <section>
            <SectionTitle icon={<Camera size={18} />} label={t('stopPhotos')} />
            {stopPhotos.length === 0 ? (
              <div className="flex items-center gap-3 rounded-2xl border border-dashed border-white/12 px-4 py-4 text-mist">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gold-400/10 text-gold-300">
                  <Camera size={20} />
                </span>
                <span className="text-[0.95rem]">{t('noPhotosHere')}</span>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {stopPhotos.slice(0, 9).map((p) => (
                  <Thumb
                    key={p.id}
                    photo={p}
                    onClick={() => {
                      selectStop(null)
                      setTab('photos')
                    }}
                  />
                ))}
              </div>
            )}
          </section>

          <button className="btn-gold !min-h-16 w-full text-[1.15rem]" onClick={() => setNavOpen(true)}>
            <Navigation size={22} strokeWidth={2.4} /> {t('navigateNext')}
          </button>
        </div>
      </BottomSheet>
      {navOpen && <NavChooser stop={stop} onClose={() => setNavOpen(false)} />}
    </>
  )
}

function SectionTitle({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <h3 className="mb-2.5 flex items-center gap-2 text-[1.05rem] font-semibold">
      <span className="text-gold-300">{icon}</span>
      {label}
    </h3>
  )
}

function Thumb({ photo, onClick }: { photo: Photo; onClick: () => void }) {
  const url = usePhotoUrl(photo)
  return (
    <button onClick={onClick} className="pressable aspect-square overflow-hidden rounded-2xl border border-white/10 bg-night-800 shadow-lg">
      {url ? (
        <img src={url} alt={photo.caption ?? ''} className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <span className="flex h-full items-center justify-center text-fog">
          <Camera size={22} />
        </span>
      )}
    </button>
  )
}
