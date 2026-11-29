import { BottomSheet } from '../BottomSheet'
import { useT } from '../../i18n'
import { appleMapsUrl, googleMapsUrl, isIOS } from '../../lib/navigation'
import type { Stop } from '../../lib/backend/types'

/** "Open in Google Maps / Apple Maps" chooser (Apple first on iOS) */
export function NavChooser({ stop, onClose }: { stop: Stop | null; onClose: () => void }) {
  const t = useT()
  if (!stop) return null
  const google = (
    <a key="g" className="btn-gold w-full" href={googleMapsUrl(stop.lat, stop.lng)} target="_blank" rel="noopener noreferrer" onClick={onClose} data-testid="nav-google">
      🧭 {t('openGoogleMaps')}
    </a>
  )
  const apple = (
    <a key="a" className="btn-ghost w-full" href={appleMapsUrl(stop.lat, stop.lng)} target="_blank" rel="noopener noreferrer" onClick={onClose} data-testid="nav-apple">
       {t('openAppleMaps')}
    </a>
  )
  return (
    <BottomSheet open onClose={onClose} title={t('navigateTo', { name: stop.name })}>
      <div className="flex flex-col gap-3 pb-2">
        {isIOS() ? [apple, google] : [google, apple]}
        <button className="btn-ghost w-full" onClick={onClose}>
          {t('cancel')}
        </button>
      </div>
    </BottomSheet>
  )
}
