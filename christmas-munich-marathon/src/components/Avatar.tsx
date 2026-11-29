import type { Profile } from '../lib/backend/types'

export function Avatar({ profile, size = 44, faded = false, ring = false }: { profile: Pick<Profile, 'emoji' | 'color' | 'display_name'>; size?: number; faded?: boolean; ring?: boolean }) {
  return (
    <span
      title={profile.display_name}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border-[3px] ${ring ? 'border-gold-400' : 'border-white'} shadow-md`}
      style={{ width: size, height: size, background: profile.color, fontSize: size * 0.52, opacity: faded ? 0.4 : 1, filter: faded ? 'grayscale(0.7)' : undefined }}
    >
      <span aria-hidden>{profile.emoji}</span>
    </span>
  )
}
