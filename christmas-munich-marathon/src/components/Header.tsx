import { useT } from '../i18n'
import { useApp } from '../store/appStore'
import { Avatar } from './Avatar'

/** top bar: title, offline / realtime / sharing indicators, settings */
export function Header() {
  const t = useT()
  const me = useApp((s) => s.me)
  const online = useApp((s) => s.online)
  const realtime = useApp((s) => s.realtime)
  const sharing = useApp((s) => s.sharing)
  const open = useApp((s) => s.setSettingsOpen)
  return (
    <header className="relative z-[1000] bg-night-950/95 backdrop-blur" style={{ paddingTop: 'var(--safe-top)' }}>
      <div className="flex h-14 items-center gap-2 px-3">
        <div className="min-w-0 flex-1 truncate font-display text-xl font-bold text-gold-400">🎄 {t('appShort')}</div>
        <button
          onClick={() => open(true)}
          className={`chip !min-h-10 !px-3 text-sm ${sharing ? 'border-pine-400 text-pine-400' : 'border-white/30 text-white/60'}`}
          data-testid="sharing-chip"
        >
          {sharing ? '📡' : '⏸️'} <span className="hidden min-[380px]:inline">{sharing ? t('sharingOn') : t('sharingOff')}</span>
        </button>
        {me && (
          <button onClick={() => open(true)} aria-label={t('settings')} className="rounded-full p-0.5">
            <Avatar profile={me} size={42} />
          </button>
        )}
      </div>
      {!online ? (
        <div className="bg-berry-600 px-3 py-1.5 text-center text-base font-bold text-white" data-testid="offline-banner">
          📵 {t('offline')} – {t('offlineHint')}
        </div>
      ) : realtime === 'disconnected' ? (
        <div className="bg-gold-600 px-3 py-1 text-center text-sm font-bold text-night-950">{t('realtimeDisconnected')}</div>
      ) : null}
    </header>
  )
}
