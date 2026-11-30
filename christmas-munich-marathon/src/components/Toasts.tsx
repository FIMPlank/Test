import { AlertTriangle, CheckCircle2, Info, Siren } from 'lucide-react'
import { useApp } from '../store/appStore'

const ICON = { info: Info, success: CheckCircle2, error: AlertTriangle, alert: Siren }

export function Toasts() {
  const toasts = useApp((s) => s.toasts)
  const dismiss = useApp((s) => s.dismissToast)
  return (
    <div className="pointer-events-none fixed inset-x-0 z-[2000] flex flex-col items-center gap-2 px-3" style={{ top: 'calc(var(--safe-top) + 72px)' }} aria-live="polite">
      {toasts.map((t) => {
        const Icon = ICON[t.kind]
        const tone =
          t.kind === 'error'
            ? 'text-berry-300'
            : t.kind === 'alert'
              ? 'text-white'
              : t.kind === 'success'
                ? 'text-pine-300'
                : 'text-gold-300'
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex w-full max-w-md animate-toast-in items-center gap-3 rounded-[1.35rem] py-2.5 pl-3.5 pr-2.5 text-[1.02rem] font-semibold ${
              t.kind === 'alert' ? 'border border-berry-300/40 shadow-[0_18px_40px_-12px_rgba(229,56,59,.8)]' : 'glass-strong'
            }`}
            style={t.kind === 'alert' ? { background: 'var(--wine-gradient)' } : undefined}
            role={t.kind === 'alert' || t.kind === 'error' ? 'alert' : 'status'}
            onClick={() => dismiss(t.id)}
          >
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${t.kind === 'alert' ? 'animate-pulse bg-white/20' : 'bg-white/[0.06]'} ${tone}`}>
              <Icon size={20} strokeWidth={2.2} />
            </span>
            <span className="min-w-0 flex-1 py-1 leading-snug">{t.text}</span>
            {t.action && (
              <button
                className="pressable min-h-11 shrink-0 rounded-full bg-white px-4 text-[0.95rem] font-bold text-night-950"
                onClick={(e) => {
                  e.stopPropagation()
                  t.action!.run()
                  dismiss(t.id)
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
