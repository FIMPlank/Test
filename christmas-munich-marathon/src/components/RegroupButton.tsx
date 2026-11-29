import { useEffect, useState } from 'react'
import { useApp } from '../store/appStore'
import { backend } from '../lib/backend'
import { useT } from '../i18n'

/** "I'm lost" – first tap arms (3 s), second tap broadcasts my position to everyone */
export function RegroupButton({ className = '' }: { className?: string }) {
  const t = useT()
  const [armed, setArmed] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!armed) return
    const id = setTimeout(() => setArmed(false), 3000)
    return () => clearTimeout(id)
  }, [armed])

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
      className={`flex min-h-16 min-w-16 flex-col items-center justify-center rounded-full border-4 px-3 font-bold text-white shadow-xl shadow-berry-600/40 transition active:scale-95 disabled:opacity-60 ${
        armed ? 'animate-pulse border-gold-300 bg-berry-600' : 'border-white/80 bg-berry-500'
      } ${className}`}
    >
      <span className="text-2xl leading-none">🆘</span>
      <span className="text-xs leading-tight">{armed ? t('regroup') : t('regroupShort')}</span>
    </button>
  )
}
