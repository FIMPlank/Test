import { useEffect } from 'react'
import { useApp } from '../store/appStore'
import { acquireWakeLock, releaseWakeLock, wakeLockSupported } from '../lib/wakeLock'

/** keeps the screen on while store.wakeLockWanted; re-acquires after the tab becomes visible again */
export function useWakeLock() {
  const wanted = useApp((s) => s.wakeLockWanted)
  useEffect(() => {
    if (!wanted || !wakeLockSupported()) return
    void acquireWakeLock()
    const onVis = () => {
      if (document.visibilityState === 'visible') void acquireWakeLock()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      void releaseWakeLock()
    }
  }, [wanted])
}
