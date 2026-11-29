import { useEffect, useState, type ReactNode } from 'react'
import { useT } from '../i18n'
import { useApp } from '../store/appStore'
import { backend } from '../lib/backend'
import { BottomSheet } from '../components/BottomSheet'
import { Avatar } from '../components/Avatar'
import { AVATAR_COLORS, AVATAR_EMOJIS } from '../data/avatars'
import { LANGS } from '../i18n/strings'
import { config } from '../config'

const isIOS = typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))

function SwitchRow({ label, hint, checked, onChange, testId, disabled }: { label: string; hint?: ReactNode; checked: boolean; onChange: (v: boolean) => void; testId: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      data-testid={testId}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex min-h-16 w-full items-center gap-4 rounded-2xl border-2 border-white/15 bg-night-800 px-4 py-3 text-left disabled:opacity-50"
    >
      <span className="flex-1">
        <span className="block text-lg font-bold">{label}</span>
        {hint && <span className="mt-0.5 block text-base text-white/70">{hint}</span>}
      </span>
      <span className={`relative h-9 w-16 shrink-0 rounded-full transition ${checked ? 'bg-pine-500' : 'bg-white/25'}`}>
        <span className={`absolute top-1 h-7 w-7 rounded-full bg-white shadow transition-all ${checked ? 'left-8' : 'left-1'}`} />
      </span>
    </button>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-6">
      <h3 className="mb-2 text-base font-bold uppercase tracking-wider text-gold-400">{title}</h3>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  )
}

export function SettingsSheet() {
  const t = useT()
  const open = useApp((s) => s.settingsOpen)
  const setOpen = useApp((s) => s.setSettingsOpen)
  const me = useApp((s) => s.me)
  const setMe = useApp((s) => s.setMe)
  const sharing = useApp((s) => s.sharing)
  const setSharing = useApp((s) => s.setSharing)
  const wake = useApp((s) => s.wakeLockWanted)
  const setWake = useApp((s) => s.setWakeLockWanted)
  const lang = useApp((s) => s.lang)
  const setLang = useApp((s) => s.setLang)
  const toast = useApp((s) => s.toast)

  const [name, setName] = useState(me?.display_name ?? '')
  const [emoji, setEmoji] = useState(me?.emoji ?? '🎅')
  const [color, setColor] = useState(me?.color ?? AVATAR_COLORS[0])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open && me) {
      setName(me.display_name)
      setEmoji(me.emoji)
      setColor(me.color)
    }
  }, [open, me])

  const wakeSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator
  const dirty = !!me && (name.trim() !== me.display_name || emoji !== me.emoji || color !== me.color)

  async function saveProfile() {
    if (!name.trim()) return toast(t('joinNameRequired'), 'error')
    setSaving(true)
    try {
      setMe(await backend.updateProfile({ display_name: name.trim(), emoji, color }))
      toast(t('saved'), 'success', { ttl: 1500 })
    } catch (e) {
      toast(t('error', { msg: (e as Error).message }), 'error')
    } finally {
      setSaving(false)
    }
  }

  function toggleSharing(on: boolean) {
    setSharing(on)
    if (!on) backend.deleteLocation().catch(() => {})
  }

  async function signOut() {
    if (!confirm(t('confirmSignOut'))) return
    await backend.signOut().catch(() => {})
    setOpen(false)
    setMe(null)
  }

  if (!me) return null
  return (
    <BottomSheet open={open} onClose={() => setOpen(false)} title={`⚙️ ${t('settings')}`} tall>
      <Section title={t('shareLocation')}>
        <SwitchRow label={t('shareLocation')} hint={t('shareLocationHint')} checked={sharing} onChange={toggleSharing} testId="toggle-sharing" />
        <SwitchRow
          label={t('wakeLock')}
          hint={wakeSupported ? t('wakeLockHint') : t('wakeLockUnsupported')}
          checked={wake && wakeSupported}
          onChange={setWake}
          disabled={!wakeSupported}
          testId="toggle-wakelock"
        />
        <p className={`rounded-2xl px-4 py-3 text-base font-semibold ${isIOS ? 'border-2 border-gold-400 bg-gold-400/15 text-gold-300' : 'bg-night-800 text-white/80'}`}>
          📱 {t('iosBackgroundWarning')}
        </p>
      </Section>

      <Section title={t('profile')}>
        <div className="flex items-center gap-3">
          <Avatar profile={{ emoji, color, display_name: name }} size={64} />
          <input className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} aria-label={t('joinName')} />
        </div>
        <div className="grid grid-cols-8 gap-1.5">
          {AVATAR_EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              aria-pressed={emoji === e}
              onClick={() => setEmoji(e)}
              className={`flex aspect-square items-center justify-center rounded-xl border-[3px] text-2xl ${emoji === e ? 'border-gold-400 bg-night-700' : 'border-transparent bg-night-800'}`}
            >
              {e}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-8 gap-2">
          {AVATAR_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={c}
              aria-pressed={color === c}
              onClick={() => setColor(c)}
              className={`aspect-square rounded-full border-4 ${color === c ? 'border-white' : 'border-night-700'}`}
              style={{ background: c }}
            />
          ))}
        </div>
        {dirty && (
          <button className="btn-gold w-full" onClick={saveProfile} disabled={saving}>
            {t('save')}
          </button>
        )}
      </Section>

      <Section title={t('language')}>
        <div className="grid grid-cols-2 gap-3">
          {LANGS.map((l) => (
            <button key={l.id} className={lang === l.id ? 'btn-gold' : 'btn-ghost'} aria-pressed={lang === l.id} onClick={() => setLang(l.id)}>
              {l.label}
            </button>
          ))}
        </div>
      </Section>

      <Section title={t('installApp')}>
        <p className="text-base text-white/85">{isIOS ? t('installHintIos') : t('installHintAndroid')}</p>
        <p className="text-base text-white/60">{isIOS ? t('installHintAndroid') : t('installHintIos')}</p>
      </Section>

      <button className="btn-red mb-4 w-full" onClick={signOut}>
        🚪 {t('signOut')}
      </button>
      <p className="pb-2 text-center text-sm text-white/40">
        {t('version')} 1.0 · {config.demo ? 'Demo' : 'Supabase'}
      </p>
    </BottomSheet>
  )
}
