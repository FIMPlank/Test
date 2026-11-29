import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useT } from '../i18n'

/** Modal bottom sheet. Drag the handle down / tap backdrop / Esc to close. */
export function BottomSheet({
  open,
  onClose,
  title,
  eyebrow,
  children,
  tall = false,
  testId,
}: {
  open: boolean
  onClose: () => void
  title?: ReactNode
  eyebrow?: ReactNode
  children: ReactNode
  tall?: boolean
  testId?: string
}) {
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
    <div className="fixed inset-0 z-[1500] flex items-end justify-center" role="dialog" aria-modal="true" data-testid={testId}>
      <div className="absolute inset-0 animate-fade-in bg-night-950/65 backdrop-blur-[3px]" onClick={onClose} />
      <div
        ref={panel}
        className={`glass-strong relative flex w-full max-w-xl animate-sheet-in flex-col rounded-t-[2rem] !border-b-0 transition-transform ${tall ? 'h-[90dvh]' : 'max-h-[88dvh]'}`}
        style={{ paddingBottom: 'calc(var(--safe-bottom) + 14px)' }}
      >
        {/* warm glow along the top edge */}
        <div className="pointer-events-none absolute inset-x-10 -top-px h-px bg-gradient-to-r from-transparent via-gold-300/70 to-transparent" />
        <div
          className="flex touch-none justify-center pb-1 pt-3"
          onPointerDown={(e) => {
            startY.current = e.clientY
            if (panel.current) panel.current.style.transition = 'none'
          }}
          onPointerMove={(e) => {
            if (startY.current == null || !panel.current) return
            panel.current.style.transform = `translateY(${Math.max(0, e.clientY - startY.current)}px)`
          }}
          onPointerUp={(e) => {
            const dy = startY.current == null ? 0 : e.clientY - startY.current
            startY.current = null
            if (!panel.current) return
            panel.current.style.transition = ''
            if (dy > 90) onClose()
            else panel.current.style.transform = ''
          }}
        >
          <div className="h-1.5 w-12 rounded-full bg-white/25" />
        </div>
        {(title || eyebrow) && (
          <div className="flex items-start gap-3 px-5 pb-3 pt-1">
            <div className="min-w-0 flex-1">
              {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
              {title && <div className="font-display text-[1.6rem] font-semibold leading-tight">{title}</div>}
            </div>
            <button className="icon-btn !h-11 !w-11 shrink-0" onClick={onClose} aria-label={t('close')}>
              <X size={22} strokeWidth={2.2} />
            </button>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-2">{children}</div>
      </div>
    </div>
  )
}
