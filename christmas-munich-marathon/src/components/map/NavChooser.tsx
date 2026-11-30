import { ChevronRight, Map as MapIcon, MapPinned } from 'lucide-react'
import { BottomSheet } from '../BottomSheet'
import { useT } from '../../i18n'
import { appleMapsUrl, googleMapsUrl, isIOS } from '../../lib/navigation'
import type { Stop } from '../../lib/backend/types'

/** "Open in Google Maps / Apple Maps" chooser (Apple first on iOS) */
export function NavChooser({ stop, onClose }: { stop: Stop | null; onClose: () => void }) {
  const t = useT()
  if (!stop) return null
  const rows = [
    {
      key: 'g',
      testId: 'nav-google',
      href: googleMapsUrl(stop.lat, stop.lng),
      label: t('openGoogleMaps'),
      icon: <MapPinned size={26} strokeWidth={2.1} />,
      tile: 'linear-gradient(135deg,#4f8cff 0%,#1a5fd6 100%)',
    },
    {
      key: 'a',
      testId: 'nav-apple',
      href: appleMapsUrl(stop.lat, stop.lng),
      label: t('openAppleMaps'),
      icon: <MapIcon size={26} strokeWidth={2.1} />,
      tile: 'linear-gradient(135deg,#5fd38d 0%,#1e8a56 100%)',
    },
  ]
  if (isIOS()) rows.reverse()
  return (
    <BottomSheet open onClose={onClose} eyebrow={t('navigateNext')} title={stop.name} testId="nav-chooser">
      <div className="flex flex-col gap-3 pb-2">
        {stop.subtitle && <p className="-mt-1 mb-1 text-[0.95rem] text-mist">{stop.subtitle}</p>}
        {rows.map((r) => (
          <a
            key={r.key}
            href={r.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            data-testid={r.testId}
            className="glass pressable flex min-h-[76px] items-center gap-4 rounded-[1.35rem] px-4"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[0.9rem] text-white shadow-lg" style={{ background: r.tile }}>
              {r.icon}
            </span>
            <span className="flex-1 text-[1.1rem] font-semibold">{r.label}</span>
            <ChevronRight size={22} className="text-fog" />
          </a>
        ))}
        <button className="btn-ghost mt-1 w-full" onClick={onClose}>
          {t('cancel')}
        </button>
      </div>
    </BottomSheet>
  )
}
