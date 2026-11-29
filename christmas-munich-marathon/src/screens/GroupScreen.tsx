import { useEffect, useMemo, useState } from 'react'
import { Check, Cookie, Crown, Flag, MapPin, Trophy, Wine } from 'lucide-react'
import { useAgo, useT } from '../i18n'
import { config } from '../config'
import { useApp, entriesFor, scoreFor, stopStatuses } from '../store/appStore'
import { Avatar } from '../components/Avatar'
import type { Profile } from '../lib/backend/types'

type Ranked = { p: Profile; s: ReturnType<typeof scoreFor>; rank: number }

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
  const myStatuses = useMemo(() => stopStatuses(sortedStops, checklist, me?.id), [sortedStops, checklist, me?.id])
  const people = useMemo(() => {
    const list = Object.values(profiles)
    if (me && !profiles[me.id]) list.push(me)
    return list
  }, [profiles, me])

  const ranked = useMemo<Ranked[]>(() => {
    const rows = people
      .map((p) => ({ p, s: scoreFor(checklist, p.id, config.treatGoal) }))
      .sort((a, b) => b.s.points - a.s.points || a.p.display_name.localeCompare(b.p.display_name))
    // ties share a rank
    let lastPts = -1
    let lastRank = 0
    return rows.map((r, i) => {
      const rank = r.s.points === lastPts ? lastRank : i + 1
      lastPts = r.s.points
      lastRank = rank
      return { ...r, rank }
    })
  }, [people, checklist])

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

  const freshness = (userId: string): { text: string; state: 'fresh' | 'stale' | 'none' } => {
    const l = locations[userId]
    if (!l) return { text: '', state: 'none' }
    const stale = now - new Date(l.updated_at).getTime() > config.staleAfterMs
    return { text: ago(l.updated_at, now), state: stale ? 'stale' : 'fresh' }
  }

  const podium = ranked.slice(0, 3)
  const rest = ranked.slice(3)
  // visual order: 2nd · 1st · 3rd
  const podiumOrder = podium.length === 3 ? [podium[1], podium[0], podium[2]] : podium.length === 2 ? [podium[1], podium[0]] : podium

  return (
    <section className="space-y-5 px-4 pb-6">
      <header className="flex items-end justify-between gap-3 px-1 pt-2">
        <div>
          <div className="eyebrow">{t('members', { n: people.length })}</div>
          <h1 className="font-display text-[2rem] font-semibold leading-tight">{t('leaderboard')}</h1>
        </div>
        <span className="mb-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-400/12 text-gold-300 ring-1 ring-gold-400/25">
          <Trophy size={22} />
        </span>
      </header>

      {/* podium + ranking */}
      <div className="card ring-gold relative overflow-hidden !px-3 !pb-4 !pt-6" data-testid="leaderboard">
        <div className="pointer-events-none absolute left-1/2 top-[-90px] h-56 w-56 -translate-x-1/2 rounded-full bg-gold-400/15 blur-3xl" />
        <div className="relative flex items-end justify-center gap-2">
          {podiumOrder.map((r) => (
            <PodiumSpot key={r.p.id} r={r} isMe={r.p.id === me?.id} />
          ))}
        </div>

        {rest.length > 0 && (
          <ol className="relative mt-4 space-y-1.5">
            {rest.map((r) => {
              const isMe = r.p.id === me?.id
              return (
                <li
                  key={r.p.id}
                  className={`flex items-center gap-3 rounded-2xl px-3 py-2 ${isMe ? 'bg-gold-400/10 ring-1 ring-gold-400/35' : 'bg-white/[0.03]'}`}
                >
                  <span className="tnum w-6 text-center text-[0.95rem] font-bold text-fog">{r.rank}</span>
                  <Avatar profile={r.p} size={38} ring={isMe} />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate font-semibold ${isMe ? 'text-gold-200' : ''}`}>
                      {r.p.display_name}
                      {isMe && <span className="font-normal text-gold-300/80"> · {t('you')}</span>}
                    </span>
                    <Stats s={r.s} />
                  </span>
                  <span className="tnum shrink-0 font-display text-[1.15rem] font-semibold text-gold-300">{t('points', { n: r.s.points })}</span>
                </li>
              )
            })}
          </ol>
        )}
        <p className="relative mt-4 px-1 text-center text-[0.78rem] text-balance text-fog">{t('pointsExplain')}</p>
      </div>

      {/* who did what */}
      <div className="card !bg-none !bg-[#0e1630] !px-0 !pb-3">
        <div className="mb-3 px-4">
          <h2 className="font-display text-[1.35rem] font-semibold leading-tight">{t('groupGrid')}</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.78rem] font-medium text-fog">
            <span className="flex items-center gap-1.5">
              <span className="flex h-[18px] w-[18px] items-center justify-center rounded-[6px]" style={{ background: 'var(--gold-gradient)' }}>
                <Wine size={11} className="text-night-950" strokeWidth={3} />
              </span>
              {t('gluehwein')}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="flex h-[18px] w-[18px] items-center justify-center rounded-[6px] border border-pine-400/70 bg-pine-500/10">
                <Check size={11} className="text-pine-300" strokeWidth={3} />
              </span>
              {t('checkedIn')}
            </span>
          </div>
        </div>

        <div className="fade-x">
          <div className="no-scrollbar overflow-x-auto overscroll-x-contain" data-testid="group-grid">
            <table className="border-separate border-spacing-0 text-center">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 min-w-[8.5rem] bg-[#0e1630] pl-4 shadow-[8px_0_12px_-10px_rgba(0,0,0,.9)]" />
                  {sortedStops.map((s, i) => {
                    const isFinish = i === sortedStops.length - 1
                    const current = myStatuses[s.id] === 'current'
                    return (
                      <th key={s.id} className="px-[3px] pb-2">
                        <button
                          onClick={() => {
                            selectStop(s.id)
                            setTab('map')
                          }}
                          title={s.name}
                          aria-label={t('stopNumber', { n: s.order }) + ' – ' + s.name}
                          className={`pressable tnum flex h-10 w-10 items-center justify-center rounded-full text-[0.9rem] font-bold ${
                            current ? 'text-night-950' : 'border border-white/12 bg-white/[0.04] text-mist'
                          }`}
                          style={current ? { background: 'var(--gold-gradient)', boxShadow: '0 6px 16px -6px rgba(240,196,96,.8)' } : undefined}
                        >
                          {isFinish ? <Flag size={15} strokeWidth={2.4} /> : s.order}
                        </button>
                      </th>
                    )
                  })}
                  <th className="px-3 pb-2 text-berry-300" title={t('treats')}>
                    <Cookie size={18} className="mx-auto" />
                  </th>
                </tr>
              </thead>
              <tbody>
                {ranked.map(({ p }) => {
                  const isMe = p.id === me?.id
                  const g = grid[p.id]
                  const f = freshness(p.id)
                  const treats = g?.treats ?? 0
                  return (
                    <tr key={p.id}>
                      <th
                        scope="row"
                        className={`sticky left-0 z-10 border-t border-white/[0.06] py-2 pl-4 pr-2 text-left shadow-[8px_0_12px_-10px_rgba(0,0,0,.9)] ${isMe ? 'bg-[#1a1d2a]' : 'bg-[#0e1630]'}`}
                      >
                        {isMe && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full" style={{ background: 'var(--gold-gradient)' }} />}
                        <span className="flex items-center gap-2.5">
                          <span className="relative">
                            <Avatar profile={p} size={34} faded={f.state === 'stale'} />
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0e1630] ${
                                f.state === 'fresh' ? 'bg-pine-400' : f.state === 'stale' ? 'bg-gold-400' : 'bg-fog'
                              }`}
                            />
                          </span>
                          <span className="min-w-0">
                            <span className={`block max-w-[5.5rem] truncate text-[0.95rem] font-semibold ${isMe ? 'text-gold-200' : ''}`}>{p.display_name}</span>
                            {f.text && (
                              <span className={`flex items-center gap-0.5 whitespace-nowrap text-[0.7rem] ${f.state === 'stale' ? 'text-gold-300' : 'text-fog'}`}>
                                <MapPin size={10} /> {f.text}
                              </span>
                            )}
                          </span>
                        </span>
                      </th>
                      {sortedStops.map((s) => {
                        const glueh = g?.glueh.has(s.id)
                        const ci = g?.checkin.has(s.id)
                        return (
                          <td key={s.id} className={`border-t border-white/[0.06] px-[3px] py-2 ${isMe ? 'bg-gold-400/[0.04]' : ''}`}>
                            {glueh ? (
                              <span
                                className="mx-auto flex h-10 w-10 animate-pop items-center justify-center rounded-xl text-night-950 shadow-[0_6px_14px_-6px_rgba(240,196,96,.8)]"
                                style={{ background: 'var(--gold-gradient)' }}
                                aria-label={t('gluehweinDone')}
                              >
                                <Wine size={18} strokeWidth={2.4} />
                                <span className="sr-only">🍷</span>
                              </span>
                            ) : ci ? (
                              <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-pine-400/60 bg-pine-500/10 text-pine-300" aria-label={t('checkedIn')}>
                                <Check size={18} strokeWidth={2.8} />
                              </span>
                            ) : (
                              <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.025]" aria-label="–">
                                <span className="h-1 w-1 rounded-full bg-white/20" />
                              </span>
                            )}
                          </td>
                        )
                      })}
                      <td className={`border-t border-white/[0.06] px-3 py-2 ${isMe ? 'bg-gold-400/[0.04]' : ''}`}>
                        <div className="flex flex-col items-center gap-1">
                          <span className={`tnum text-[0.85rem] font-bold ${treats >= config.treatGoal ? 'text-gold-300' : 'text-mist'}`}>
                            {treats}/{config.treatGoal}
                          </span>
                          <span className="block h-1 w-9 overflow-hidden rounded-full bg-white/10">
                            <span
                              className="block h-full rounded-full"
                              style={{ width: `${Math.min(100, (treats / config.treatGoal) * 100)}%`, background: 'var(--gold-gradient)' }}
                            />
                          </span>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  )
}

function Stats({ s }: { s: Ranked['s'] }) {
  return (
    <span className="tnum flex items-center gap-2.5 text-[0.78rem] text-fog">
      <span className="flex items-center gap-1">
        <Wine size={12} /> {s.gluehwein}
      </span>
      <span className="flex items-center gap-1">
        <Cookie size={12} /> {s.treats}
      </span>
      <span className="flex items-center gap-1">
        <MapPin size={12} /> {s.checkins}
      </span>
    </span>
  )
}

function PodiumSpot({ r, isMe }: { r: Ranked; isMe: boolean }) {
  const t = useT()
  const first = r.rank === 1
  const height = r.rank === 1 ? 'h-[5.5rem]' : r.rank === 2 ? 'h-16' : 'h-12'
  const avatar = first ? 72 : 56
  const plinth =
    r.rank === 1
      ? 'linear-gradient(180deg, rgba(240,196,96,.35), rgba(240,196,96,.06))'
      : r.rank === 2
        ? 'linear-gradient(180deg, rgba(200,210,235,.22), rgba(200,210,235,.04))'
        : 'linear-gradient(180deg, rgba(205,127,50,.25), rgba(205,127,50,.04))'
  return (
    <div className="flex w-[31%] max-w-[8.5rem] flex-col items-center">
      <div className="relative mb-2">
        {first && <Crown size={26} className="absolute -top-6 left-1/2 -translate-x-1/2 text-gold-300 drop-shadow-[0_2px_8px_rgba(240,196,96,.7)]" fill="currentColor" />}
        <Avatar profile={r.p} size={avatar} ring={first || isMe} />
      </div>
      <div className={`w-full truncate text-center text-[0.95rem] font-semibold ${isMe ? 'text-gold-200' : ''}`}>
        {r.p.display_name}
        {isMe && <span className="text-[0.8rem] font-normal text-gold-300/80"> · {t('you')}</span>}
      </div>
      <div className={`tnum font-display font-semibold ${first ? 'text-gold-gradient text-[1.45rem]' : 'text-[1.15rem] text-snow'}`}>{t('points', { n: r.s.points })}</div>
      <div
        className={`mt-2 flex w-full ${height} items-start justify-center rounded-t-2xl border border-b-0 border-white/10 pt-2`}
        style={{ background: plinth }}
      >
        <span className={`tnum font-display text-[1.6rem] font-semibold ${first ? 'text-gold-200' : 'text-white/60'}`}>{r.rank}</span>
      </div>
    </div>
  )
}
