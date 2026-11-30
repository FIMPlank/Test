import { useEffect, useState, type ReactNode } from 'react'
import { Check, Download, Info, Languages, Loader2, LogOut, MonitorSmartphone, Radio, Smartphone, Sun } from 'lucide-react'
import { useT } from '../i18n'
import { useApp } from '../store/appStore'
import { backend } from '../lib/backend'
import { BottomSheet } from '../components/BottomSheet'
import { Avatar } from '../components/Avatar'
import { AVATAR_COLORS, AVATAR_EMOJIS } from '../data/avatars'
import { LANGS } from '../i18n/strings'
import { config } from '../config'

const isIOS = typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))

type Tint = 'gold' | 'pine' | 'berry' | 'blue'
const TINT: Record<Tint, string> = {
  gold: 'bg-gold-400/20 text-gold-200 ring-gold-300/30',
  pine: 'bg-pine-500/15 text-pine-300 ring-pine-300/20',
  berry: 'bg-berry-500/15 text-berry-300 ring-berry-300/20',
  blue: 'bg-[#3a86ff]/15 text-[#8db8ff] ring-[#8db8ff]/20',
}

function IconTile({ tint, children }: { tint: Tint; children: ReactNode }) {
  return <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${TINT[tint]}`}>{children}</span>
}

/** premium pill switch (visual only; the row owns role="switch") */
function Switch({ on, tone = 'pine' }: { on: boolean; tone?: 'pine' | 'gold' }) {
  return (
    <span
      aria-hidden
      className="relative h-[34px] w-[58px] shrink-0 rounded-full transition-[background,box-shadow] duration-300"
      style={{
        background: on ? (tone === 'gold' ? 'var(--gold-gradient)' : 'var(--pine-gradient)') : 'rgba(255,255,255,.12)',
        boxShadow: on ? 'inset 0 1px 0 rgba(255,255,255,.4), 0 6px 16px -6px rgba(47,181,116,.7)' : 'inset 0 1px 3px rgba(0,0,0,.45), inset 0 0 0 1px rgba(255,255,255,.08)',
      }}
    >
      <span
        className="absolute top-[3px] h-[28px] w-[28px] rounded-full bg-white"
        style={{
          left: on ? 27 : 3,
          transition: 'left 380ms cubic-bezier(0.34,1.56,0.64,1)',
          boxShadow: '0 3px 8px rgba(0,0,0,.35), 0 0 0 .5px rgba(0,0,0,.08)',
        }}
      />
    </span>
  )
}

function SwitchRow({ icon, tint, label, hint, checked, onChange, testId, disabled }: { icon: ReactNode; tint: Tint; label: string; hint?: ReactNode; checked: boolean; onChange: (v: boolean) => void; testId: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      data-testid={testId}
      disabled={disabled}
      onClick={() => {
        navigator.vibrate?.(10)
        onChange(!checked)
      }}
      className="flex min-h-[4.25rem] w-full items-center gap-3.5 px-4 py-3 text-left transition-colors active:bg-white/[0.04] disabled:opacity-45"
    >
      <IconTile tint={tint}>{icon}</IconTile>
      <span className="min-w-0 flex-1">
        <span className="block text-[1.02rem] font-semibold">{label}</span>
        {hint && <span className="mt-0.5 block text-[0.85rem] leading-snug text-fog">{hint}</span>}
      </span>
      <Switch on={checked} />
    </button>
  )
}

/** iOS-style inset grouped list */
function Group({ title, children, footer }: { title?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <section className="mb-6">
      {title && <h3 className="eyebrow mb-2 px-1">{title}</h3>}
      <div className="glass divide-y divide-white/[0.07] overflow-hidden rounded-[1.4rem]">{children}</div>
      {footer && <div className="mt-2.5 px-1">{footer}</div>}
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
    <BottomSheet open={open} onClose={() => setOpen(false)} eyebrow={t('appShort')} title={t('settings')} tall testId="settings-sheet">
      {/* profile hero */}
      <section className="mb-6">
        <div className="glass overflow-hidden rounded-[1.4rem]">
          <div className="flex items-center gap-4 p-4">
            <span key={emoji + color} className="animate-pop">
              <Avatar profile={{ emoji, color, display_name: name }} size={64} ring />
            </span>
            <div className="min-w-0 flex-1">
              <div className="eyebrow !text-[0.62rem]">{t('profile')}</div>
              <input
                className="mt-1 w-full border-0 border-b border-transparent bg-transparent p-0 pb-0.5 text-snow outline-none transition-colors focus:border-gold-400/60"
                style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', fontWeight: 600, letterSpacing: '-0.02em' }}
                value={name}
                maxLength={40}
                onChange={(e) => setName(e.target.value)}
                aria-label={t('joinName')}
              />
            </div>
          </div>
          <div className="border-t border-white/[0.07] px-2 py-3">
            <div className="no-scrollbar fade-x flex gap-1.5 overflow-x-auto px-2 py-1">
              {AVATAR_EMOJIS.map((e) => {
                const on = emoji === e
                return (
                  <button
                    key={e}
                    type="button"
                    aria-pressed={on}
                    aria-label={e}
                    onClick={() => setEmoji(e)}
                    className={`pressable flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-[1.45rem] ${on ? 'bg-gold-400/15' : 'bg-white/[0.045]'}`}
                    style={on ? { boxShadow: '0 0 0 2px #f0c460' } : undefined}
                  >
                    {e}
                  </button>
                )
              })}
            </div>
            <div className="mt-3 flex justify-between gap-2 px-2">
              {AVATAR_COLORS.map((c) => {
                const on = color === c
                return (
                  <button
                    key={c}
                    type="button"
                    aria-label={c}
                    aria-pressed={on}
                    onClick={() => setColor(c)}
                    className="pressable flex aspect-square w-full max-w-11 items-center justify-center rounded-full"
                    style={{
                      background: `radial-gradient(120% 120% at 30% 22%, color-mix(in srgb, ${c} 50%, white) 0%, ${c} 48%, color-mix(in srgb, ${c} 70%, black) 100%)`,
                      boxShadow: on ? `0 0 0 2px #0e172f, 0 0 0 4px ${c}` : 'inset 0 1px 1px rgba(255,255,255,.35)',
                    }}
                  >
                    {on && <Check size={16} strokeWidth={3} className="text-white drop-shadow" />}
                  </button>
                )
              })}
            </div>
          </div>
          {dirty && (
            <div className="animate-fade-in border-t border-white/[0.07] p-3">
              <button className="btn-gold w-full !text-[#1d1305]" onClick={saveProfile} disabled={saving}>
                {saving ? <Loader2 size={20} className="animate-spin" /> : <Check size={20} strokeWidth={2.6} />} {t('save')}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* location & screen */}
      <Group
        title={t('shareLocation')}
        footer={
          <div className={`flex gap-3 rounded-2xl px-3.5 py-3 text-[0.86rem] leading-snug ${isIOS ? 'border border-gold-400/35 bg-gold-500/10 text-gold-100' : 'border border-white/[0.07] bg-white/[0.03] text-mist'}`}>
            <Info size={18} className={`mt-0.5 shrink-0 ${isIOS ? 'text-gold-300' : 'text-fog'}`} />
            <span>{t('iosBackgroundWarning')}</span>
          </div>
        }
      >
        <SwitchRow icon={<Radio size={20} />} tint="pine" label={t('shareLocation')} hint={t('shareLocationHint')} checked={sharing} onChange={toggleSharing} testId="toggle-sharing" />
        <SwitchRow
          icon={<Sun size={20} />}
          tint="gold"
          label={t('wakeLock')}
          hint={wakeSupported ? t('wakeLockHint') : t('wakeLockUnsupported')}
          checked={wake && wakeSupported}
          onChange={setWake}
          disabled={!wakeSupported}
          testId="toggle-wakelock"
        />
      </Group>

      {/* language */}
      <Group title={t('language')}>
        <div className="flex items-center gap-3.5 px-4 py-3">
          <IconTile tint="blue">
            <Languages size={20} />
          </IconTile>
          <div className="relative grid flex-1 grid-cols-2 rounded-2xl bg-night-950/60 p-1 ring-1 ring-inset ring-white/[0.07]">
            <span
              aria-hidden
              className="absolute bottom-1 top-1 w-[calc(50%-4px)] rounded-xl transition-[left] duration-300"
              style={{ left: lang === LANGS[0].id ? 4 : 'calc(50%)', background: 'var(--gold-gradient)', boxShadow: '0 6px 14px -6px rgba(224,169,58,.8), inset 0 1px 0 rgba(255,255,255,.5)', transitionTimingFunction: 'cubic-bezier(0.34,1.56,0.64,1)' }}
            />
            {LANGS.map((l) => (
              <button
                key={l.id}
                className={`relative z-10 min-h-12 rounded-xl text-[0.95rem] font-semibold transition-colors ${lang === l.id ? '!text-night-950' : '!text-mist'}`}
                aria-pressed={lang === l.id}
                onClick={() => setLang(l.id)}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>
      </Group>

      {/* install */}
      <Group title={t('installApp')}>
        <div className="flex items-start gap-3.5 px-4 py-3.5">
          <IconTile tint="gold">
            <Download size={20} />
          </IconTile>
          <div className="min-w-0 flex-1 space-y-2 text-[0.92rem] leading-snug">
            <p className="flex gap-2 text-snow">
              <Smartphone size={16} className="mt-0.5 shrink-0 text-fog" /> {isIOS ? t('installHintIos') : t('installHintAndroid')}
            </p>
            <p className="flex gap-2 text-fog">
              <MonitorSmartphone size={16} className="mt-0.5 shrink-0" /> {isIOS ? t('installHintAndroid') : t('installHintIos')}
            </p>
          </div>
        </div>
      </Group>

      {/* sign out */}
      <Group>
        <button onClick={signOut} className="flex min-h-[3.75rem] w-full items-center gap-3.5 px-4 text-left text-[1.02rem] font-semibold !text-berry-300 transition-colors active:bg-berry-500/10">
          <IconTile tint="berry">
            <LogOut size={20} />
          </IconTile>
          {t('signOut')}
        </button>
      </Group>

      <p className="tnum pb-3 text-center text-[0.75rem] tracking-wide text-fog">
        {t('version')} 1.0 · {config.demo ? 'Demo' : 'Supabase'} · Christkindl München
      </p>
    </BottomSheet>
  )
}
