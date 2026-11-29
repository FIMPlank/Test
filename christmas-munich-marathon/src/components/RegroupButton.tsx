import { useEffect, useState } from 'react'
import { Siren } from 'lucide-react'
import { useApp } from '../store/appStore'
import { backend } from '../lib/backend'
import { useT } from '../i18n'

const ARM_MS = 3000

/** "I'm lost" – first tap arms (3 s, countdown ring), second tap broadcasts my position to everyone */
export function RegroupButton({ className = '' }: { className?: string }) {
  const t = useT()
  const [armed, setArmed] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!armed) return
    const id = setTimeout(() => setArmed(false), ARM_MS)
    return () => clearTimeout(id)
  }, [armed])

  // optional key (added to strings.ts by the parent); fall back gracefully
  const confirmLabel = t('regroupConfirm')

  async function onTap() {
    const s = useApp.getState()
    if (!s.myPosition) {
      s.toast(t('regroupNeedsPosition'), 'error')
      return
    }
    if (!armed) {
      setArmed(true)
      navigator.vibrate?.(50)
      return
    }
    setArmed(false)
    setBusy(true)
    navigator.vibrate?.([80, 60, 80])
    try {
      const p = s.myPosition
      await backend.upsertLocation({ lat: p.lat, lng: p.lng, accuracy: Math.round(p.accuracy), regroup: true })
      s.toast(t('regroupSent'), 'success')
    } catch (e) {
      s.toast(t('error', { msg: String((e as Error)?.message ?? e) }), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      data-testid="btn-regroup"
      onClick={onTap}
      disabled={busy}
      aria-label={t('regroup')}
      className={`relative flex h-[60px] items-center overflow-hidden rounded-full text-white transition-[width,box-shadow] duration-300 ease-[var(--ease-out-expo)] active:scale-95 disabled:opacity-60 ${
        armed ? 'w-[min(300px,calc(100vw-24px))] shadow-[0_0_0_4px_rgba(255,107,107,.25),0_16px_36px_-10px_rgba(229,56,59,.95)]' : 'w-[60px] shadow-[0_14px_30px_-10px_rgba(229,56,59,.85)]'
      } ${className}`}
      style={{ background: 'var(--wine-gradient)' }}
    >
      {/* gloss + hairline */}
      <span className="pointer-events-none absolute inset-0 rounded-full border border-white/35" />
      <span className="pointer-events-none absolute inset-x-2 top-0.5 h-1/2 rounded-full bg-gradient-to-b from-white/30 to-transparent" />
      <span className="relative flex h-[60px] w-[60px] shrink-0 items-center justify-center">
        {armed && (
          <svg className="absolute inset-1.5" viewBox="0 0 48 48" aria-hidden>
            <circle cx="24" cy="24" r="21" fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="3" />
            <circle
              cx="24"
              cy="24"
              r="21"
              fill="none"
              stroke="#fff"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 21}
              transform="rotate(-90 24 24)"
              style={{ animation: `cmm-countdown ${ARM_MS}ms linear forwards` }}
            />
          </svg>
        )}
        <Siren size={26} strokeWidth={2.3} className={armed ? 'animate-pulse' : ''} />
      </span>
      <span className={`whitespace-nowrap pr-5 text-left leading-tight transition-opacity duration-200 ${armed ? 'opacity-100' : 'opacity-0'}`}>
        <span className="block text-[0.95rem] font-bold">{confirmLabel}</span>
        <span className="block text-[0.72rem] font-medium text-white/80">{t('regroup')}</span>
      </span>
      <style>{`@keyframes cmm-countdown { from { stroke-dashoffset: 0 } to { stroke-dashoffset: ${2 * Math.PI * 21} } }`}</style>
    </button>
  )
}
