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
      <div className="flex h-full animate-fade-in flex-col items-center justify-center gap-5">
        <Snowfall />
        <img src="/icons/icon-192.png" alt="" width={96} height={96} className="rounded-[1.6rem] shadow-[0_20px_50px_-12px_rgba(240,196,96,.45)]" />
        <div className="text-center">
          <div className="eyebrow">Christkindl · München</div>
          <div className="mt-1 font-display text-3xl font-semibold text-gold-gradient">Munich Marathon</div>
        </div>
        <div className="h-1 w-28 overflow-hidden rounded-full bg-white/10" aria-label={t('loading')}>
          <div className="h-full w-full animate-shimmer bg-[linear-gradient(90deg,transparent,#f0c460,transparent)] bg-[length:200%_100%]" />
        </div>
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
      {tab !== 'map' && (
        <>
          {/* soft scrims so scrolled content dissolves under the floating chrome */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-[999] bg-gradient-to-b from-night-900 via-night-900/85 to-transparent" style={{ height: 'calc(var(--chrome-top) + 18px)' }} />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[999] bg-gradient-to-t from-night-950 via-night-950/80 to-transparent" style={{ height: 'calc(var(--chrome-bottom) + 10px)' }} />
        </>
      )}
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
