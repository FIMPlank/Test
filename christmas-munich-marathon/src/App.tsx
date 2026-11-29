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
    <div className="relative h-full overflow-hidden">
      {/* content fills the whole screen; header + dock float above it (see --chrome-top/--chrome-bottom) */}
      <main className="absolute inset-0 z-[2]">
        {/* map stays mounted so it doesn't re-init on every tab switch */}
        <div className={tab === 'map' ? 'absolute inset-0' : 'hidden'}>
          <MapScreen />
        </div>
        {tab === 'checklist' && <Scroll key="checklist"><ChecklistScreen /></Scroll>}
        {tab === 'group' && <Scroll key="group"><GroupScreen /></Scroll>}
        {tab === 'photos' && <Scroll key="photos"><PhotosScreen /></Scroll>}
      </main>
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[1000] [&>*]:pointer-events-auto">
        <Header />
        <StaleBanner />
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[1000] [&>*]:pointer-events-auto">
        <TabBar />
      </div>
      <SettingsSheet />
    </div>
  )
}

function Scroll({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 animate-fade-in overflow-y-auto overscroll-contain" style={{ paddingTop: 'var(--chrome-top)', paddingBottom: 'var(--chrome-bottom)' }}>
      <div className="mx-auto max-w-xl">{children}</div>
    </div>
  )
}
