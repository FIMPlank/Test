import { Camera, Map, Users, Wine, type LucideIcon } from 'lucide-react'
import { useT } from '../i18n'
import { useApp, type Tab } from '../store/appStore'
import type { StringKey } from '../i18n/strings'

const TABS: { id: Tab; icon: LucideIcon; label: StringKey }[] = [
  { id: 'map', icon: Map, label: 'tabMap' },
  { id: 'checklist', icon: Wine, label: 'tabChecklist' },
  { id: 'group', icon: Users, label: 'tabGroup' },
  { id: 'photos', icon: Camera, label: 'tabPhotos' },
]

/** Floating glass dock. Active tab = gold pill. */
export function TabBar() {
  const t = useT()
  const tab = useApp((s) => s.tab)
  const setTab = useApp((s) => s.setTab)
  return (
    <nav className="relative z-[1000] px-3 pt-2" style={{ paddingBottom: 'calc(var(--safe-bottom) + 10px)' }}>
      <div className="glass-strong mx-auto grid max-w-md grid-cols-4 gap-1 rounded-[1.6rem] p-1.5">
        {TABS.map((x) => {
          const active = tab === x.id
          const Icon = x.icon
          return (
            <button
              key={x.id}
              onClick={() => {
                if (!active) navigator.vibrate?.(8)
                setTab(x.id)
              }}
              aria-current={active ? 'page' : undefined}
              data-testid={`tab-${x.id}`}
              className={`pressable relative flex h-[60px] flex-col items-center justify-center gap-1 rounded-[1.2rem] text-[0.72rem] font-semibold tracking-wide ${
                active ? 'text-night-950' : 'text-mist'
              }`}
              style={active ? { background: 'var(--gold-gradient)', boxShadow: '0 10px 24px -12px rgba(224,169,58,.9), inset 0 1px 0 rgba(255,255,255,.55)' } : undefined}
            >
              <Icon size={24} strokeWidth={active ? 2.4 : 1.9} />
              {t(x.label)}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
