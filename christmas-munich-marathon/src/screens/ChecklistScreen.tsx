import { useMemo, useState } from 'react'
import { Check, ChevronRight, Cookie, Flag, MapPin, Plus, Sparkles, Wine, X } from 'lucide-react'
import { useT } from '../i18n'
import { config } from '../config'
import { useApp, entriesFor, stopStatuses, type StopStatus } from '../store/appStore'
import { distanceM } from '../lib/geo'
import { ProgressBar } from '../components/ProgressBar'
import { ProgressRing } from '../components/checklist/ProgressRing'
import type { ChecklistEntry, Stop } from '../lib/backend/types'

export function ChecklistScreen() {
  const t = useT()
  const me = useApp((s) => s.me)
  const stops = useApp((s) => s.stops)
  const checklist = useApp((s) => s.checklist)
  const myPosition = useApp((s) => s.myPosition)
  const toggleGluehwein = useApp((s) => s.toggleGluehwein)
  const addTreat = useApp((s) => s.addTreat)
  const removeEntry = useApp((s) => s.removeEntry)
  const selectStop = useApp((s) => s.selectStop)
  const setTab = useApp((s) => s.setTab)
  const toast = useApp((s) => s.toast)

  const sorted = useMemo(() => [...stops].sort((a, b) => a.order - b.order), [stops])
  const mine = useMemo(() => (me ? entriesFor(checklist, me.id) : []), [checklist, me])
  const statuses = useMemo(() => stopStatuses(sorted, checklist, me?.id), [sorted, checklist, me?.id])

  const gluehweinStops = new Set(mine.filter((c) => c.kind === 'gluehwein').map((c) => c.stop_id))
  const checkinStops = new Set(mine.filter((c) => c.kind === 'checkin').map((c) => c.stop_id))
  const treats = mine.filter((c) => c.kind === 'treat').sort((a, b) => b.created_at.localeCompare(a.created_at))

  // default stop for a new treat: nearest within 300 m, else the current stop
  const defaultStopId = useMemo<number | null>(() => {
    if (myPosition) {
      let best: { s: Stop; d: number } | null = null
      for (const s of sorted) {
        const d = distanceM(myPosition, s)
        if (!best || d < best.d) best = { s, d }
      }
      if (best && best.d <= 300) return best.s.id
    }
    return sorted.find((s) => statuses[s.id] === 'current')?.id ?? null
  }, [myPosition, sorted, statuses])

  const [stopChoice, setStopChoice] = useState<string>('auto')
  const [label, setLabel] = useState('')
  const treatStopId = stopChoice === 'auto' ? defaultStopId : stopChoice === 'none' ? null : Number(stopChoice)

  const stopName = (id: number | null) => (id == null ? null : (sorted.find((s) => s.id === id)?.name ?? null))
  const presets = t('treatPresets').split(',').map((p) => p.trim()).filter(Boolean)

  const submitTreat = (text: string) => {
    const v = text.trim()
    if (!v) return
    navigator.vibrate?.(10)
    addTreat(v, treatStopId)
    setLabel('')
  }

  const removeTreat = (e: ChecklistEntry) => {
    removeEntry(e.id)
    toast(t('checklistTreatRemoved', { label: e.label ?? t('treats') }), 'info', {
      action: { label: t('undo'), run: () => addTreat(e.label ?? '', e.stop_id) },
      ttl: 6000,
    })
  }

  if (!me) return null
  const treatCount = Math.min(treats.length, config.treatGoal)

  return (
    <section className="space-y-5 px-4 pb-6">
      <header className="px-1 pt-2">
        <div className="eyebrow">{t('myProgress')}</div>
        <h1 className="font-display text-[2rem] font-semibold leading-tight">{t('stopChecklist')}</h1>
      </header>

      {/* hero: two rings */}
      <div className="card ring-gold relative overflow-hidden !px-3 !py-5">
        <div className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full bg-gold-400/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-52 w-52 rounded-full bg-berry-500/10 blur-3xl" />
        <div className="relative grid grid-cols-2 gap-2">
          <ProgressRing value={gluehweinStops.size} max={sorted.length} tone="gold" icon={<Wine size={20} strokeWidth={2.2} />} label={t('gluehwein')} />
          <ProgressRing value={treatCount} max={config.treatGoal} tone="wine" icon={<Cookie size={20} strokeWidth={2.2} />} label={t('treats')} />
        </div>
      </div>

      {/* stops timeline */}
      <div className="space-y-3">
        <div className="flex items-end justify-between gap-3 px-1">
          <div>
            <h2 className="font-display text-[1.4rem] font-semibold leading-tight">{t('gluehwein')}</h2>
            <p className="text-[0.92rem] text-mist">{t('gluehweinHint')}</p>
          </div>
        </div>

        <ol className="relative">
          {sorted.map((s, i) => (
            <StopRow
              key={s.id}
              stop={s}
              status={statuses[s.id]}
              isLast={i === sorted.length - 1}
              nextStatus={statuses[sorted[i + 1]?.id]}
              has={gluehweinStops.has(s.id)}
              checked={checkinStops.has(s.id)}
              onOpen={() => {
                selectStop(s.id)
                setTab('map')
              }}
              onToggle={() => {
                navigator.vibrate?.(12)
                toggleGluehwein(s.id)
              }}
            />
          ))}
        </ol>
      </div>

      {/* treats */}
      <div className="card space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-berry-500/15 text-berry-300 ring-1 ring-berry-400/25">
            <Cookie size={22} strokeWidth={2.1} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-[1.35rem] font-semibold leading-tight">{t('treats')}</h2>
          </div>
          {treatCount >= config.treatGoal && <Sparkles size={22} className="text-gold-300" />}
        </div>

        <ProgressBar value={treatCount} max={config.treatGoal} label={t('treatsProgress', { n: treats.length, goal: config.treatGoal })} testId="treats-progress" />

        <div className="-mx-4 fade-x">
          <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-1">
            {presets.map((p) => (
              <button key={p} className="chip shrink-0" onClick={() => submitTreat(p)}>
                <Plus size={16} className="text-gold-300" strokeWidth={2.5} />
                {p}
              </button>
            ))}
          </div>
        </div>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            submitTreat(label)
          }}
        >
          <div className="relative min-w-0 flex-1">
            <Cookie size={19} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-fog" />
            <input
              data-testid="treat-input"
              className="input !pl-11"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={t('treatLabelPlaceholder')}
              maxLength={60}
              enterKeyHint="done"
            />
          </div>
          <button data-testid="treat-add" type="submit" className={`${label.trim() ? 'btn-gold' : 'btn-ghost !text-fog'} shrink-0 !px-4`} disabled={!label.trim()} aria-label={t('add')}>
            <Plus size={22} strokeWidth={2.6} />
            <span className="hidden min-[380px]:inline">{t('add')}</span>
          </button>
        </form>

        <label className="relative block">
          <span className="sr-only">{t('treatStopLabel')}</span>
          <MapPin size={19} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gold-300" />
          <select
            className="input appearance-none !pl-11 !pr-10 text-[0.98rem]"
            value={stopChoice}
            onChange={(e) => setStopChoice(e.target.value)}
            aria-label={t('treatStopLabel')}
          >
            <option value="auto">{defaultStopId != null ? t('treatAtStop', { stop: stopName(defaultStopId) ?? '' }) : t('treatNoStop')}</option>
            {sorted.map((s) => (
              <option key={s.id} value={String(s.id)}>
                {s.order}. {s.name}
              </option>
            ))}
            <option value="none">{t('treatNoStop')}</option>
          </select>
          <ChevronRight size={18} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 rotate-90 text-fog" />
        </label>

        {treats.length > 0 && (
          <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.06] bg-night-950/40">
            {treats.map((e, i) => (
              <li key={e.id} className="flex animate-fade-in items-center gap-3 py-2 pl-3 pr-2">
                <span className="tnum flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold-400/12 text-[0.85rem] font-bold text-gold-300 ring-1 ring-gold-400/25">
                  {treats.length - i}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[1.02rem] font-semibold">{e.label ?? t('treats')}</span>
                  <span className="block truncate text-[0.82rem] text-fog">
                    {e.stop_id != null ? t('treatAtStop', { stop: stopName(e.stop_id) ?? '' }) : t('treatNoStop')}
                  </span>
                </span>
                <button className="icon-btn !h-12 !w-12 !bg-transparent !border-transparent text-fog" onClick={() => removeTreat(e)} aria-label={t('remove')}>
                  <X size={20} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

function StopRow({
  stop,
  status,
  nextStatus,
  isLast,
  has,
  checked,
  onOpen,
  onToggle,
}: {
  stop: Stop
  status: StopStatus
  nextStatus?: StopStatus
  isLast: boolean
  has: boolean
  checked: boolean
  onOpen: () => void
  onToggle: () => void
}) {
  const t = useT()
  const current = status === 'current'
  const done = status === 'done'
  return (
    <li className="relative flex gap-3 pb-3 last:pb-0">
      {/* timeline rail */}
      <div className="relative flex w-10 shrink-0 flex-col items-center">
        {!isLast && (
          <div
            className="absolute bottom-[-12px] top-[42px] w-[2px] rounded-full"
            style={{
              background: done && nextStatus === 'done' ? 'linear-gradient(#2fb574,#2fb574)' : done ? 'linear-gradient(#2fb574, rgba(240,196,96,.6))' : 'rgba(255,255,255,.1)',
            }}
          />
        )}
        <span
          className={`tnum relative mt-[22px] flex h-10 w-10 items-center justify-center rounded-full text-[0.95rem] font-bold ${
            done
              ? 'text-night-950'
              : current
                ? 'text-night-950 animate-glow'
                : 'border border-white/15 bg-night-850 text-mist'
          }`}
          style={done ? { background: 'var(--pine-gradient)' } : current ? { background: 'var(--gold-gradient)' } : undefined}
        >
          {isLast ? <Flag size={17} strokeWidth={2.4} /> : done ? <Check size={18} strokeWidth={3} /> : stop.order}
        </span>
      </div>

      <div className={`card pressable flex min-w-0 flex-1 items-center gap-3 !rounded-[1.4rem] !p-3 !pl-4 ${current ? 'ring-gold' : ''}`}>
        <button className="flex min-h-16 min-w-0 flex-1 flex-col justify-center text-left" onClick={onOpen}>
          <span className="block truncate text-[1.05rem] font-semibold leading-snug">{stop.name}</span>
          {stop.subtitle && <span className="block truncate text-[0.85rem] text-mist">{stop.subtitle}</span>}
          {(current || checked) && (
            <span className="mt-1 flex flex-wrap items-center gap-x-3 text-[0.8rem] font-semibold">
              {current && (
                <span className="flex items-center gap-1.5 text-gold-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-gold-300" /> {t('stopCurrent')}
                </span>
              )}
              {checked && (
                <span className="flex items-center gap-1 text-pine-300">
                  <MapPin size={13} strokeWidth={2.5} /> {t('checkedIn')}
                </span>
              )}
            </span>
          )}
        </button>
        <button
          data-testid={`checklist-gluehwein-${stop.id}`}
          aria-pressed={has}
          aria-label={`${t('gluehwein')} – ${stop.name}`}
          onClick={onToggle}
          className={`relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full transition-[transform,box-shadow] duration-200 active:scale-90 ${
            has ? 'text-night-950' : 'border border-white/15 bg-white/[0.05] text-gold-300 shadow-[inset_0_1px_0_rgba(255,255,255,.06)]'
          }`}
          style={
            has
              ? { background: 'var(--pine-gradient)', boxShadow: '0 10px 24px -10px rgba(47,181,116,.85), inset 0 1px 0 rgba(255,255,255,.45)' }
              : undefined
          }
        >
          {has ? <Check key="on" size={30} strokeWidth={3} className="animate-pop" /> : <Wine key="off" size={27} strokeWidth={1.9} />}
        </button>
      </div>
    </li>
  )
}
