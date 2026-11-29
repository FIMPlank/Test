import { useEffect, useMemo, useState } from 'react'
import { useAgo, useT } from '../i18n'
import { config } from '../config'
import { useApp, entriesFor, scoreFor } from '../store/appStore'
import { Avatar } from '../components/Avatar'

const MEDALS = ['🥇', '🥈', '🥉']

export function GroupScreen() {
  const t = useT()
  const ago = useAgo()
  const me = useApp((s) => s.me)
  const profiles = useApp((s) => s.profiles)
  const stops = useApp((s) => s.stops)
  const checklist = useApp((s) => s.checklist)
  const locations = useApp((s) => s.locations)
  const selectStop = useApp((s) => s.selectStop)
  const setTab = useApp((s) => s.setTab)

  // re-render every 30 s so "vor 2 Min." stays fresh
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])

  const sortedStops = useMemo(() => [...stops].sort((a, b) => a.order - b.order), [stops])
  const people = useMemo(() => {
    const list = Object.values(profiles)
    if (me && !profiles[me.id]) list.push(me)
    return list
  }, [profiles, me])

  const ranked = useMemo(
    () =>
      people
        .map((p) => ({ p, s: scoreFor(checklist, p.id, config.treatGoal) }))
        .sort((a, b) => b.s.points - a.s.points || a.p.display_name.localeCompare(b.p.display_name)),
    [people, checklist],
  )

  const grid = useMemo(() => {
    const m: Record<string, { glueh: Set<number>; checkin: Set<number>; treats: number }> = {}
    for (const p of people) {
      const e = entriesFor(checklist, p.id)
      m[p.id] = {
        glueh: new Set(e.filter((c) => c.kind === 'gluehwein' && c.stop_id != null).map((c) => c.stop_id as number)),
        checkin: new Set(e.filter((c) => c.kind === 'checkin' && c.stop_id != null).map((c) => c.stop_id as number)),
        treats: e.filter((c) => c.kind === 'treat').length,
      }
    }
    return m
  }, [people, checklist])

  const freshness = (userId: string) => {
    const l = locations[userId]
    if (!l) return { text: '', stale: false }
    const stale = now - new Date(l.updated_at).getTime() > config.staleAfterMs
    return { text: `📍 ${ago(l.updated_at, now)}`, stale }
  }

  // rank by points (ties share position)
  let lastPts = -1
  let lastRank = 0

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 pb-8">
      <section className="card" data-testid="leaderboard">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl font-bold text-gold-400">🏆 {t('leaderboard')}</h2>
          <span className="text-base font-semibold text-white/70">{t('members', { n: people.length })}</span>
        </div>
        <ol className="space-y-2">
          {ranked.map(({ p, s }, i) => {
            const rank = s.points === lastPts ? lastRank : i + 1
            lastPts = s.points
            lastRank = rank
            const isMe = p.id === me?.id
            return (
              <li
                key={p.id}
                className={`flex items-center gap-3 rounded-2xl border-2 p-2.5 ${isMe ? 'border-gold-400 bg-gold-500/15' : 'border-transparent bg-night-950/50'}`}
              >
                <span className="w-8 shrink-0 text-center text-2xl font-black">{MEDALS[rank - 1] ?? rank}</span>
                <Avatar profile={p} size={44} ring={isMe} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-lg font-bold">
                    {p.display_name}
                    {isMe && <span className="text-gold-400"> ({t('you')})</span>}
                  </span>
                  <span className="block whitespace-nowrap text-sm text-white/70">
                    🍷 {s.gluehwein} · 🥨 {s.treats} · 📍 {s.checkins}
                  </span>
                </span>
                <span className="shrink-0 whitespace-nowrap rounded-xl bg-gold-400 px-2.5 py-1 text-base font-black text-night-950">{t('points', { n: s.points })}</span>
              </li>
            )
          })}
        </ol>
        <p className="mt-3 text-sm text-white/60">{t('pointsExplain')}</p>
      </section>

      <section className="card !px-0">
        <h2 className="mb-3 px-4 text-xl font-bold">📋 {t('groupGrid')}</h2>
        <div className="overflow-x-auto overscroll-x-contain" data-testid="group-grid">
          <table className="border-separate border-spacing-0 text-center">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 min-w-36 bg-night-800 px-3 py-2 text-left text-sm text-white/70" />
                {sortedStops.map((s) => (
                  <th key={s.id} className="px-0.5 py-1">
                    <button
                      onClick={() => {
                        selectStop(s.id)
                        setTab('map')
                      }}
                      title={s.name}
                      aria-label={t('stopNumber', { n: s.order }) + ' – ' + s.name}
                      className="h-12 w-12 rounded-full bg-night-700 text-lg font-black text-gold-300 active:bg-gold-400 active:text-night-950"
                    >
                      {s.order === sortedStops.length ? '🏁' : s.order}
                    </button>
                  </th>
                ))}
                <th className="px-2 py-1 text-2xl" title={t('treats')}>
                  🥨
                </th>
              </tr>
            </thead>
            <tbody>
              {ranked.map(({ p }) => {
                const isMe = p.id === me?.id
                const g = grid[p.id]
                const f = freshness(p.id)
                const rowBg = isMe ? 'bg-[#3a3420]' : 'bg-night-800'
                return (
                  <tr key={p.id}>
                    <th
                      scope="row"
                      className={`sticky left-0 z-10 border-t border-white/10 px-3 py-2 text-left ${rowBg} ${isMe ? 'border-l-4 border-l-gold-400' : ''}`}
                    >
                      <span className="flex items-center gap-2">
                        <Avatar profile={p} size={34} faded={f.stale} />
                        <span className="min-w-0">
                          <span className={`block max-w-24 truncate text-base font-bold ${isMe ? 'text-gold-300' : ''}`}>{p.display_name}</span>
                          {f.text && <span className={`block text-xs ${f.stale ? 'text-berry-400' : 'text-white/60'}`}>{f.text}</span>}
                        </span>
                      </span>
                    </th>
                    {sortedStops.map((s) => {
                      const glueh = g?.glueh.has(s.id)
                      const ci = g?.checkin.has(s.id)
                      return (
                        <td key={s.id} className={`border-t border-white/10 px-0.5 py-1 ${isMe ? 'bg-gold-500/10' : ''}`}>
                          <span
                            className={`mx-auto flex h-11 w-11 items-center justify-center rounded-xl text-xl font-black ${
                              glueh ? 'bg-berry-500/30' : ci ? 'bg-pine-500/25 text-pine-400' : 'bg-night-950/50 text-white/20'
                            }`}
                            aria-label={glueh ? t('gluehweinDone') : ci ? t('checkedIn') : '–'}
                          >
                            {glueh ? '🍷' : ci ? '✓' : '·'}
                          </span>
                        </td>
                      )
                    })}
                    <td className={`border-t border-white/10 px-2 py-1 text-base font-bold whitespace-nowrap ${isMe ? 'bg-gold-500/10' : ''} ${(g?.treats ?? 0) >= config.treatGoal ? 'text-gold-400' : ''}`}>
                      {g?.treats ?? 0}/{config.treatGoal}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
