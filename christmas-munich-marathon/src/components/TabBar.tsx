import { useT } from '../i18n'
import { useApp, type Tab } from '../store/appStore'
import type { StringKey } from '../i18n/strings'

const TABS: { id: Tab; icon: string; label: StringKey }[] = [
  { id: 'map', icon: '🗺️', label: 'tabMap' },
  { id: 'checklist', icon: '🍷', label: 'tabChecklist' },
  { id: 'group', icon: '👥', label: 'tabGroup' },
  { id: 'photos', icon: '📸', label: 'tabPhotos' },
]

export function TabBar() {
  const t = useT()
  const tab = useApp((s) => s.tab)
  const setTab = useApp((s) => s.setTab)
  return (
    <nav className="relative z-[1000] grid grid-cols-4 border-t-2 border-gold-500/30 bg-night-950/95 backdrop-blur" style={{ paddingBottom: 'var(--safe-bottom)' }}>
      {TABS.map((x) => (
        <button
          key={x.id}
          onClick={() => setTab(x.id)}
          aria-current={tab === x.id ? 'page' : undefined}
          data-testid={`tab-${x.id}`}
          className={`flex h-[var(--tabbar-h)] flex-col items-center justify-center gap-0.5 text-sm font-bold ${tab === x.id ? 'text-gold-400' : 'text-white/70'}`}
        >
          <span className={`text-3xl leading-none transition ${tab === x.id ? 'scale-110' : 'grayscale-[0.4]'}`}>{x.icon}</span>
          {t(x.label)}
        </button>
      ))}
    </nav>
  )
}
