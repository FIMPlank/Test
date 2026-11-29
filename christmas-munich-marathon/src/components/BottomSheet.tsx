import { useEffect, useRef, type ReactNode } from 'react'
import { useT } from '../i18n'

/** Simple modal bottom sheet. Drag the handle down / tap backdrop / Esc to close. */
export function BottomSheet({ open, onClose, title, children, tall = false }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; tall?: boolean }) {
  const t = useT()
  const startY = useRef<number | null>(null)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[1500] flex items-end justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-night-950/70 backdrop-blur-[2px]" onClick={onClose} />
      <div
        ref={panel}
        className={`relative flex w-full max-w-xl flex-col rounded-t-[2rem] border-t-2 border-gold-500/40 bg-night-900 shadow-2xl ${tall ? 'h-[88dvh]' : 'max-h-[85dvh]'}`}
        style={{ paddingBottom: 'calc(var(--safe-bottom) + 12px)' }}
      >
        <div
          className="flex touch-none justify-center pb-1 pt-3"
          onPointerDown={(e) => (startY.current = e.clientY)}
          onPointerMove={(e) => {
            if (startY.current == null || !panel.current) return
            const dy = Math.max(0, e.clientY - startY.current)
            panel.current.style.transform = `translateY(${dy}px)`
          }}
          onPointerUp={(e) => {
            if (startY.current != null && e.clientY - startY.current > 90) onClose()
            if (panel.current) panel.current.style.transform = ''
            startY.current = null
          }}
        >
          <div className="h-1.5 w-14 rounded-full bg-white/30" />
        </div>
        <div className="flex items-center gap-3 px-5 pb-2">
          <div className="min-w-0 flex-1 text-xl font-bold">{title}</div>
          <button className="btn-ghost !min-h-12 !px-4" onClick={onClose} aria-label={t('close')}>
            ✕
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-2">{children}</div>
      </div>
    </div>
  )
}
