import { useEffect, useRef } from 'react'
import { useApp } from '../store/appStore'
import { t } from '../i18n'
import { isFreshRegroup } from '../lib/gpsLogic'

/** alert everyone when another member hits "I'm lost" */
export function useRegroupAlerts() {
  const locations = useApp((s) => s.locations)
  const meId = useApp((s) => s.me?.id)
  /** user_id → last regroup_at we already alerted about */
  const seen = useRef<Record<string, string>>({})

  useEffect(() => {
    const now = Date.now()
    for (const loc of Object.values(locations)) {
      if (loc.user_id === meId || !loc.regroup_at) continue
      if (!isFreshRegroup(loc.regroup_at, seen.current[loc.user_id], now)) continue
      seen.current[loc.user_id] = loc.regroup_at
      const s = useApp.getState()
      const name = s.profiles[loc.user_id]?.display_name ?? '?'
      s.toast(t('regroupAlert', { name }), 'alert', {
        ttl: 30000,
        action: { label: t('regroupShow'), run: () => useApp.getState().focusMap(loc.lat, loc.lng, 17) },
      })
      navigator.vibrate?.([300, 150, 300, 150, 600])
    }
  }, [locations, meId])
}
