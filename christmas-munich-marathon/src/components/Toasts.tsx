import { useApp } from '../store/appStore'

export function Toasts() {
  const toasts = useApp((s) => s.toasts)
  const dismiss = useApp((s) => s.dismissToast)
  return (
    <div className="pointer-events-none fixed inset-x-0 z-[2000] flex flex-col items-center gap-2 px-3" style={{ top: 'calc(var(--safe-top) + 64px)' }} aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border-2 px-4 py-3 text-lg font-semibold shadow-2xl ${
            t.kind === 'error'
              ? 'border-berry-400 bg-berry-600 text-white'
              : t.kind === 'alert'
                ? 'animate-pulse border-gold-300 bg-berry-500 text-white'
                : t.kind === 'success'
                  ? 'border-pine-400 bg-pine-700 text-white'
                  : 'border-gold-500/50 bg-night-800 text-snow'
          }`}
          role={t.kind === 'alert' || t.kind === 'error' ? 'alert' : 'status'}
          onClick={() => dismiss(t.id)}
        >
          <span className="flex-1">{t.text}</span>
          {t.action && (
            <button
              className="min-h-12 rounded-xl bg-white px-4 font-bold text-night-950"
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
      ))}
    </div>
  )
}
