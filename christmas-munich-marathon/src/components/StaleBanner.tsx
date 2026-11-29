import { useEffect, useState } from 'react'
import { useApp } from '../store/appStore'
import { useAgo, useT } from '../i18n'
import { config } from '../config'
import { isStale } from '../lib/gpsLogic'
import { useGpsSend } from '../hooks/useGeoTracking'

const SNOOZE_MS = 5 * 60_000

/** warns when members' (or my own) shared location is stale – e.g. phone locked on iPhone */
export function StaleBanner() {
  const t = useT()
  const ago = useAgo()
  const locations = useApp((s) => s.locations)
  const profiles = useApp((s) => s.profiles)
  const me = useApp((s) => s.me)
  const sharing = useApp((s) => s.sharing)
  const lastSentAt = useGpsSend((s) => s.lastSentAt)
  const [now, setNow] = useState(Date.now())
  const [snoozedUntil, setSnoozedUntil] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])

  if (now < snoozedUntil) return null

  const stale = Object.values(locations).filter((l) => l.user_id !== me?.id && isStale(l.updated_at, now, config.staleAfterMs))
  const myStale = sharing && lastSentAt != null && now - lastSentAt > config.staleAfterMs

  if (!stale.length && !myStale) return null

  let text: string
  if (myStale) text = t('iosBackgroundWarning')
  else if (stale.length === 1) text = t('locationStale', { name: profiles[stale[0].user_id]?.display_name ?? '?', time: ago(stale[0].updated_at, now) })
  else text = t('locationStaleMany', { n: stale.length })

  return (
    <button
      data-testid="stale-banner"
      onClick={() => setSnoozedUntil(Date.now() + SNOOZE_MS)}
      className="relative z-[999] flex w-full items-center gap-2 bg-gold-500 px-3 py-2 text-left text-sm font-bold text-night-950"
    >
      <span className="text-lg">⚠️</span>
      <span className="flex-1">{text}</span>
      <span aria-hidden className="text-lg">✕</span>
    </button>
  )
}
