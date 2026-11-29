import { WifiOff } from 'lucide-react'
import { useT } from '../i18n'
import { useApp } from '../store/appStore'
import { Avatar } from './Avatar'

/** Top bar: wordmark, live-sharing pill, avatar (opens settings), connectivity banners. */
export function Header() {
  const t = useT()
  const me = useApp((s) => s.me)
  const online = useApp((s) => s.online)
  const realtime = useApp((s) => s.realtime)
  const sharing = useApp((s) => s.sharing)
  const open = useApp((s) => s.setSettingsOpen)
  return (
    <header className="relative z-[1000] px-3 pb-2" style={{ paddingTop: 'calc(var(--safe-top) + 8px)' }}>
      <div className="glass-strong flex h-[58px] items-center gap-2.5 rounded-[1.4rem] pl-4 pr-1.5">
        <div className="min-w-0 flex-1 leading-none">
          <div className="eyebrow !text-[0.6rem] !tracking-[0.2em] text-gold-400/90">Christkindl · München</div>
          <div className="mt-1 truncate font-display text-[1.15rem] min-[380px]:text-[1.28rem] font-semibold text-gold-gradient">Munich Marathon</div>
        </div>
        <button
          onClick={() => open(true)}
          className={`pressable flex h-10 items-center gap-2 rounded-full border px-3 text-[0.8rem] font-semibold ${
            sharing ? 'border-pine-400/35 bg-pine-500/10 text-pine-300' : 'border-white/15 bg-white/5 text-mist'
          }`}
          data-testid="sharing-chip"
          aria-label={sharing ? t('sharingOn') : t('sharingOff')}
        >
          <span className="relative flex h-2.5 w-2.5">
            {sharing && <span className="absolute inset-0 animate-ping rounded-full bg-pine-400 opacity-70" />}
            <span className={`relative h-2.5 w-2.5 rounded-full ${sharing ? 'bg-pine-400' : 'bg-fog'}`} />
          </span>
          {sharing ? 'Live' : t('sharingOff').split(' ').pop()}
        </button>
        {me && (
          <button onClick={() => open(true)} aria-label={t('settings')} className="pressable rounded-full p-1">
            <Avatar profile={me} size={40} />
          </button>
        )}
      </div>
      {!online ? (
        <div className="mx-1 mt-2 flex animate-fade-in items-center justify-center gap-2 rounded-2xl border border-berry-400/30 bg-berry-700/70 px-3 py-2 text-[0.9rem] font-semibold text-white backdrop-blur" data-testid="offline-banner">
          <WifiOff size={17} /> {t('offline')} · <span className="font-normal opacity-90">{t('offlineHint')}</span>
        </div>
      ) : realtime === 'disconnected' ? (
        <div className="mx-1 mt-2 animate-fade-in rounded-2xl border border-gold-400/30 bg-gold-700/40 px-3 py-1.5 text-center text-[0.85rem] font-semibold text-gold-100 backdrop-blur">
          {t('realtimeDisconnected')}
        </div>
      ) : null}
    </header>
  )
}
