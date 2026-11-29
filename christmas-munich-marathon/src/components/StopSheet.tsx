import { useMemo, useState } from 'react'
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
  const statusClass = st === 'done' ? 'bg-pine-500 text-white' : st === 'current' ? 'bg-gold-400 text-night-950' : 'bg-night-700 text-white'

  return (
    <>
      <BottomSheet
        open={!navOpen}
        onClose={() => selectStop(null)}
        title={
          <div className="min-w-0" data-testid="stop-sheet">
            <div className="flex items-center gap-2 text-sm font-semibold text-white/70">
              <span>{isFinish ? `🏁 ${t('finish')}` : t('stopNumber', { n: stop.order })}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${statusClass}`}>{statusLabel}</span>
            </div>
            <div className="truncate font-display text-2xl text-gold-400">{stop.name}</div>
          </div>
        }
      >
        <div className="flex flex-col gap-4 pb-2">
          <div className="flex flex-wrap items-center gap-x-3 text-base text-white/80">
            {stop.subtitle && <span>{stop.subtitle}</span>}
            {myPos && <span className="font-semibold text-gold-300">· {t('distanceAway', { d: formatDistance(distanceM(myPos, stop)) })}</span>}
          </div>

          {/* Glühwein toggle */}
          <button
            data-testid="stop-gluehwein-toggle"
            aria-pressed={!!myGluehwein}
            onClick={() => toggleGluehwein(stop.id)}
            className={`flex min-h-20 w-full items-center gap-4 rounded-3xl border-[3px] px-5 text-left transition active:scale-[0.98] ${
              myGluehwein ? 'border-pine-400 bg-pine-700' : 'border-gold-400 bg-night-800'
            }`}
          >
            <span className="text-4xl">{myGluehwein ? '✅' : '🍷'}</span>
            <span className="flex-1">
              <span className="block text-xl font-bold">{myGluehwein ? t('gluehweinDone') : t('gluehwein')}</span>
              <span className="block text-sm text-white/70">{t('gluehweinHint')}</span>
            </span>
          </button>

          {/* check-in */}
          {myCheckin ? (
            <div className="chip w-fit border-pine-400 text-pine-400">📍 {t('checkedIn')}</div>
          ) : (
            <button className="btn-ghost w-full" onClick={() => checkIn(stop.id)} data-testid="stop-checkin">
              📍 {t('checkInManually')}
            </button>
          )}

          {/* treats */}
          <section>
            <h3 className="mb-2 text-lg font-bold">🥨 {t('treats')}</h3>
            {myTreats.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-2">
                {myTreats.map((c) => (
                  <button key={c.id} className="chip border-pine-400 bg-pine-700/60" onClick={() => removeEntry(c.id)} aria-label={`${t('remove')}: ${c.label ?? ''}`}>
                    {c.label ?? '🍪'} <span className="text-white/60">✕</span>
                  </button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {presets.map((p) => (
                <button key={p} className="chip border-gold-500/50 active:bg-gold-400 active:text-night-950" onClick={() => addTreat(p, stop.id)}>
                  + {p}
                </button>
              ))}
            </div>
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (!custom.trim()) return
                addTreat(custom, stop.id)
                setCustom('')
              }}
            >
              <input className="input flex-1" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder={t('treatLabelPlaceholder')} maxLength={40} enterKeyHint="done" />
              <button className="btn-gold" type="submit" disabled={!custom.trim()}>
                {t('add')}
              </button>
            </form>
          </section>

          {/* who was here */}
          {visitors.length > 0 && (
            <section>
              <h3 className="mb-2 text-lg font-bold">👥 {t('whoWasHere')}</h3>
              <div className="flex flex-wrap gap-3">
                {visitors.map((p) => (
                  <div key={p.id} className="flex flex-col items-center gap-1 text-sm">
                    <Avatar profile={p} size={44} ring={p.id === me?.id} />
                    <span className="max-w-16 truncate">{p.id === me?.id ? t('you') : p.display_name}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* photos */}
          <section>
            <h3 className="mb-2 text-lg font-bold">📸 {t('stopPhotos')}</h3>
            {stopPhotos.length === 0 ? (
              <p className="text-white/60">{t('noPhotosHere')}</p>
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

          <button className="btn-gold w-full !min-h-16 text-xl" onClick={() => setNavOpen(true)}>
            🧭 {t('navigateNext')}
          </button>
        </div>
      </BottomSheet>
      {navOpen && <NavChooser stop={stop} onClose={() => setNavOpen(false)} />}
    </>
  )
}

function Thumb({ photo, onClick }: { photo: Photo; onClick: () => void }) {
  const url = usePhotoUrl(photo)
  return (
    <button onClick={onClick} className="aspect-square overflow-hidden rounded-xl bg-night-800">
      {url ? <img src={url} alt={photo.caption ?? ''} className="h-full w-full object-cover" loading="lazy" /> : <span className="text-2xl">📷</span>}
    </button>
  )
}
