import type { Profile } from '../lib/backend/types'

/** Emoji-on-colour avatar with a soft inner highlight; `ring` adds a gold halo (= you / selected). */
export function Avatar({ profile, size = 44, faded = false, ring = false }: { profile: Pick<Profile, 'emoji' | 'color' | 'display_name'>; size?: number; faded?: boolean; ring?: boolean }) {
  const c = profile.color
  return (
    <span
      title={profile.display_name}
      className="relative inline-flex shrink-0 items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.5,
        opacity: faded ? 0.42 : 1,
        filter: faded ? 'grayscale(0.75)' : undefined,
        background: `radial-gradient(120% 120% at 30% 20%, color-mix(in srgb, ${c} 55%, white) 0%, ${c} 45%, color-mix(in srgb, ${c} 70%, black) 100%)`,
        boxShadow: ring
          ? `0 0 0 2px #070c1a, 0 0 0 4px #f0c460, 0 6px 18px -4px rgba(240,196,96,.55)`
          : `0 0 0 2px rgba(255,255,255,.9), 0 6px 16px -6px rgba(0,0,0,.7), inset 0 1px 1px rgba(255,255,255,.35)`,
      }}
    >
      <span aria-hidden className="leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]">
        {profile.emoji}
      </span>
    </span>
  )
}
