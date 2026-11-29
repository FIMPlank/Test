import { useMemo, useState } from 'react'
import { useT } from '../i18n'
import { config } from '../config'
import { useApp, entriesFor, stopStatuses, type StopStatus } from '../store/appStore'
import { distanceM } from '../lib/geo'
import { ProgressBar } from '../components/ProgressBar'
import type { ChecklistEntry, Stop } from '../lib/backend/types'

const STATUS_STYLE: Record<StopStatus, string> = {
  done: 'border-pine-500/70 bg-pine-700/25',
  current: 'border-gold-400 bg-gold-500/10 shadow-[0_0_18px_rgba(255,212,92,0.25)]',
  upcoming: 'border-white/10 bg-night-800/80',
}
const BADGE_STYLE: Record<StopStatus, string> = {
  done: 'bg-pine-500 text-night-950',
  current: 'bg-gold-400 text-night-950',
  upcoming: 'bg-night-700 text-white/80',
}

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
    const current = sorted.find((s) => statuses[s.id] === 'current')
    return current?.id ?? null
  }, [myPosition, sorted, statuses])

  const [stopChoice, setStopChoice] = useState<string>('auto')
  const [label, setLabel] = useState('')
  const treatStopId = stopChoice === 'auto' ? defaultStopId : stopChoice === 'none' ? null : Number(stopChoice)

  const stopName = (id: number | null) => (id == null ? null : (sorted.find((s) => s.id === id)?.name ?? null))
  const presets = t('treatPresets').split(',').map((p) => p.trim()).filter(Boolean)

  const submitTreat = (text: string) => {
    const v = text.trim()
    if (!v) return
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

  return (
    <div className="mx-auto max-w-xl space-y-5 p-4 pb-8">
      {/* progress */}
      <section className="card space-y-4">
        <h2 className="font-display text-2xl font-bold text-gold-400">✨ {t('myProgress')}</h2>
        <ProgressBar
          value={gluehweinStops.size}
          max={sorted.length}
          label={`🍷 ${t('gluehweinProgress', { n: gluehweinStops.size, total: sorted.length })}`}
          colour="red"
        />
        <ProgressBar
          value={Math.min(treats.length, config.treatGoal)}
          max={config.treatGoal}
          label={`🥨 ${t('treatsProgress', { n: treats.length, goal: config.treatGoal })}`}
          colour="gold"
          testId="treats-progress"
        />
      </section>

      {/* stops */}
      <section className="space-y-3">
        <div>
          <h2 className="text-xl font-bold">🍷 {t('gluehwein')}</h2>
          <p className="text-base text-white/70">{t('gluehweinHint')}</p>
        </div>
        <ol className="space-y-3">
          {sorted.map((s) => {
            const status = statuses[s.id]
            const has = gluehweinStops.has(s.id)
            const checked = checkinStops.has(s.id)
            return (
              <li key={s.id} className={`flex items-center gap-3 rounded-3xl border-2 p-3 ${STATUS_STYLE[status]}`}>
                <button
                  className="flex min-h-16 min-w-0 flex-1 items-center gap-3 text-left"
                  onClick={() => {
                    selectStop(s.id)
                    setTab('map')
                  }}
                >
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-black ${BADGE_STYLE[status]}`}>
                    {s.order === sorted.length ? '🏁' : s.order}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-lg font-bold">{s.name}</span>
                    {s.subtitle && <span className="block truncate text-sm text-white/70">{s.subtitle}</span>}
                    <span className="mt-0.5 flex flex-wrap gap-x-2 text-sm font-semibold">
                      {status === 'current' && <span className="text-gold-400">● {t('stopCurrent')}</span>}
                      {checked && <span className="text-pine-400">📍 {t('checkedIn')}</span>}
                    </span>
                  </span>
                </button>
                <button
                  data-testid={`checklist-gluehwein-${s.id}`}
                  aria-pressed={has}
                  aria-label={`${t('gluehwein')} – ${s.name}`}
                  onClick={() => toggleGluehwein(s.id)}
                  className={`flex h-[72px] w-[72px] shrink-0 flex-col items-center justify-center rounded-2xl border-[3px] text-3xl font-black transition active:scale-90 ${
                    has
                      ? 'border-pine-400 bg-pine-500 text-night-950 shadow-[0_0_16px_rgba(95,211,141,0.5)]'
                      : 'border-dashed border-white/40 bg-night-950/60'
                  }`}
                >
                  {has ? '✓' : '🍷'}
                </button>
              </li>
            )
          })}
        </ol>
      </section>

      {/* treats */}
      <section className="card space-y-4">
        <h2 className="text-xl font-bold">🥨 {t('treats')}</h2>
        <ProgressBar value={Math.min(treats.length, config.treatGoal)} max={config.treatGoal} label={t('treatsProgress', { n: treats.length, goal: config.treatGoal })} />

        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button key={p} className="chip border-gold-500/50 bg-night-950/50 active:bg-gold-400 active:text-night-950" onClick={() => submitTreat(p)}>
              {p}
            </button>
          ))}
        </div>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            submitTreat(label)
          }}
        >
          <input
            data-testid="treat-input"
            className="input min-w-0 flex-1"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={t('treatLabelPlaceholder')}
            maxLength={60}
            enterKeyHint="done"
          />
          <button data-testid="treat-add" type="submit" className="btn-gold shrink-0" disabled={!label.trim()}>
            + {t('add')}
          </button>
        </form>

        <label className="block">
          <span className="mb-1 block text-base font-semibold text-white/80">📍</span>
          <select className="input" value={stopChoice} onChange={(e) => setStopChoice(e.target.value)} aria-label={t('treatAtStop', { stop: '' })}>
            <option value="auto">
              {defaultStopId != null ? t('treatAtStop', { stop: stopName(defaultStopId) ?? '' }) : t('treatNoStop')} ✨
            </option>
            {sorted.map((s) => (
              <option key={s.id} value={String(s.id)}>
                {s.order}. {s.name}
              </option>
            ))}
            <option value="none">{t('treatNoStop')}</option>
          </select>
        </label>

        {treats.length > 0 && (
          <ul className="space-y-2">
            {treats.map((e) => (
              <li key={e.id} className="flex items-center gap-3 rounded-2xl bg-night-950/60 p-2 pl-4">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-lg font-semibold">{e.label ?? '🥨'}</span>
                  <span className="block truncate text-sm text-white/60">
                    {e.stop_id != null ? t('treatAtStop', { stop: stopName(e.stop_id) ?? '' }) : t('treatNoStop')}
                  </span>
                </span>
                <button className="btn-ghost !min-h-12 !px-4 text-base" onClick={() => removeTreat(e)} aria-label={t('remove')}>
                  🗑️
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
