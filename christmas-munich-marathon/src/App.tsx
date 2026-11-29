import { useEffect } from 'react'
import { useApp } from './store/appStore'
import { Header } from './components/Header'
import { TabBar } from './components/TabBar'
import { Toasts } from './components/Toasts'
import { Snowfall } from './components/Snowfall'
import { StaleBanner } from './components/StaleBanner'
import { JoinScreen } from './screens/JoinScreen'
import { MapScreen } from './screens/MapScreen'
import { ChecklistScreen } from './screens/ChecklistScreen'
import { GroupScreen } from './screens/GroupScreen'
import { PhotosScreen } from './screens/PhotosScreen'
import { SettingsSheet } from './screens/SettingsSheet'
import { useOnline } from './hooks/useOnline'
import { useGeoTracking } from './hooks/useGeoTracking'
import { useWakeLock } from './hooks/useWakeLock'
import { useRegroupAlerts } from './hooks/useRegroupAlerts'
import { startUploadQueue } from './lib/uploadQueue'
import { useT } from './i18n'

export default function App() {
  const booting = useApp((s) => s.booting)
  const me = useApp((s) => s.me)
  const boot = useApp((s) => s.boot)
  const t = useT()
  useOnline()

  useEffect(() => {
    boot()
  }, [boot])

  if (booting)
    return (
      <div className="flex h-full items-center justify-center text-xl text-gold-400">
        <Snowfall />
        🎄 {t('loading')}
      </div>
    )

  return (
    <>
      <Snowfall />
      {me ? <MemberApp /> : <JoinScreen />}
      <Toasts />
    </>
  )
}

/** everything that only runs once the user has joined */
function MemberApp() {
  const tab = useApp((s) => s.tab)
  const loadAll = useApp((s) => s.loadAll)
  const startRealtime = useApp((s) => s.startRealtime)
  const toast = useApp((s) => s.toast)

  useEffect(() => {
    loadAll().catch((e) => toast(String(e?.message ?? e), 'error'))
    const stop = startRealtime()
    const stopQueue = startUploadQueue()
    return () => {
      stop()
      stopQueue()
    }
  }, [loadAll, startRealtime, toast])

  useGeoTracking()
  useWakeLock()
  useRegroupAlerts()

  return (
    <div className="relative flex h-full flex-col">
      <Header />
      <StaleBanner />
      <main className="relative z-[2] min-h-0 flex-1">
        {/* map stays mounted so it doesn't re-init on every tab switch */}
        <div className={tab === 'map' ? 'absolute inset-0' : 'hidden'}>
          <MapScreen />
        </div>
        {tab === 'checklist' && <Scroll><ChecklistScreen /></Scroll>}
        {tab === 'group' && <Scroll><GroupScreen /></Scroll>}
        {tab === 'photos' && <Scroll><PhotosScreen /></Scroll>}
      </main>
      <TabBar />
      <SettingsSheet />
    </div>
  )
}

function Scroll({ children }: { children: React.ReactNode }) {
  return <div className="absolute inset-0 overflow-y-auto overscroll-contain">{children}</div>
}
