import { useState, type CSSProperties } from 'react'
import { AlertCircle, ArrowRight, Check, FlaskConical, Globe, KeyRound, Loader2, User } from 'lucide-react'
import { useT } from '../i18n'
import { useApp } from '../store/appStore'
import { backend, BackendError } from '../lib/backend'
import { config } from '../config'
import { AVATAR_COLORS, AVATAR_EMOJIS } from '../data/avatars'
import { Avatar } from '../components/Avatar'
import { LANGS } from '../i18n/strings'
import { HeroSkyline } from '../components/join/HeroSkyline'
import { RouteStrip } from '../components/join/RouteStrip'

/** staggered entrance: each block rises in 70 ms after the previous */
const rise = (i: number): CSSProperties => ({ animation: `cmm-rise 700ms cubic-bezier(0.16,1,0.3,1) ${120 + i * 70}ms both` })

export function JoinScreen() {
  const t = useT()
  const setMe = useApp((s) => s.setMe)
  const lang = useApp((s) => s.lang)
  const setLang = useApp((s) => s.setLang)
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState(() => AVATAR_EMOJIS[Math.floor(Math.random() * AVATAR_EMOJIS.length)])
  const [color, setColor] = useState(() => AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)])
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setError(t('joinNameRequired'))
    setBusy(true)
    setError(null)
    try {
      const profile = await backend.join({ displayName: name.trim(), emoji, color, groupCode: code })
      navigator.vibrate?.(15)
      setMe(profile)
    } catch (err) {
      navigator.vibrate?.([30, 40, 30])
      if (err instanceof BackendError && err.code === 'bad_code') setError(t('joinBadCode'))
      else setError(t('joinError', { msg: (err as Error)?.message ?? String(err) }))
    } finally {
      setBusy(false)
    }
  }

  const other = LANGS.find((l) => l.id !== lang)

  return (
    <div className="relative z-10 h-full overflow-y-auto overscroll-contain" style={{ paddingBottom: 'calc(var(--safe-bottom) + 28px)' }}>
      <style>{`@keyframes cmm-rise { from { opacity: 0; transform: translateY(14px) } to { opacity: 1; transform: none } }`}</style>

      {/* hero */}
      <div className="relative mx-auto max-w-md">
        <HeroSkyline className="block h-auto w-full" />
        <div className="absolute inset-x-0 flex justify-end px-4" style={{ top: 'calc(var(--safe-top) + 12px)' }}>
          <button type="button" className="chip !min-h-10 !bg-night-950/50 !px-3.5 !text-[0.85rem] backdrop-blur-md" onClick={() => setLang(lang === 'de' ? 'en' : 'de')}>
            <Globe size={16} className="text-gold-300" /> {other?.label}
          </button>
        </div>
      </div>

      <form onSubmit={submit} className="relative mx-auto -mt-6 flex max-w-md flex-col gap-5 px-4" noValidate>
        {/* wordmark */}
        <div className="text-center" style={rise(0)}>
          <div className="eyebrow !tracking-[0.24em]">Christkindl-Tour · München · 2026</div>
          <h1 className="mt-3 font-display leading-[0.95]">
            <span className="block text-[1.65rem] font-normal italic text-snow/90">Christmas</span>
            <span className="mt-1 block text-[2.85rem] font-semibold text-gold-gradient max-[370px]:text-[2.45rem]">Munich Marathon</span>
          </h1>
          <p className="mx-auto mt-4 max-w-[22rem] text-[1rem] leading-relaxed text-mist">{t('joinIntro')}</p>
        </div>

        <div style={rise(1)}>
          <RouteStrip />
        </div>

        {/* identity card */}
        <div className="card !p-0" style={rise(2)}>
          {/* live preview */}
          <div className="flex items-center gap-4 border-b border-white/[0.07] px-4 py-4">
            <span key={emoji + color} className="animate-pop">
              <Avatar profile={{ emoji, color, display_name: name || '?' }} size={68} ring />
            </span>
            <div className="min-w-0 flex-1">
              <div className="eyebrow !text-[0.62rem]">{t('you')}</div>
              <div className={`mt-1 truncate font-display text-[1.55rem] font-semibold leading-tight ${name.trim() ? 'text-snow' : 'text-fog'}`}>
                {name.trim() || t('joinNamePlaceholder')}
              </div>
            </div>
          </div>

          <div className="space-y-5 p-4">
            <Field icon={<User size={20} />} label={t('joinName')}>
              <input
                className="input !pl-12"
                data-testid="join-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('joinNamePlaceholder')}
                maxLength={40}
                autoComplete="nickname"
                enterKeyHint="next"
              />
            </Field>

            <fieldset>
              <legend className="mb-2.5 text-[0.9rem] font-semibold text-mist">{t('joinAvatar')}</legend>
              <div className="grid grid-cols-8 gap-1.5">
                {AVATAR_EMOJIS.map((e) => {
                  const on = emoji === e
                  return (
                    <button
                      type="button"
                      key={e}
                      aria-pressed={on}
                      aria-label={e}
                      onClick={() => {
                        navigator.vibrate?.(8)
                        setEmoji(e)
                      }}
                      className={`pressable flex aspect-square items-center justify-center rounded-full text-[1.55rem] leading-none ${
                        on ? 'animate-pop bg-gold-400/15' : 'bg-white/[0.045] hover:bg-white/[0.08]'
                      }`}
                      style={on ? { boxShadow: '0 0 0 2px #f0c460, 0 6px 16px -6px rgba(240,196,96,.6)' } : { boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.06)' }}
                    >
                      {e}
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-2.5 text-[0.9rem] font-semibold text-mist">{t('joinColor')}</legend>
              <div className="grid grid-cols-8 gap-2.5">
                {AVATAR_COLORS.map((c) => {
                  const on = color === c
                  return (
                    <button
                      type="button"
                      key={c}
                      aria-label={c}
                      aria-pressed={on}
                      onClick={() => {
                        navigator.vibrate?.(8)
                        setColor(c)
                      }}
                      className="pressable flex aspect-square items-center justify-center rounded-full"
                      style={{
                        background: `radial-gradient(120% 120% at 30% 22%, color-mix(in srgb, ${c} 50%, white) 0%, ${c} 48%, color-mix(in srgb, ${c} 70%, black) 100%)`,
                        boxShadow: on
                          ? `0 0 0 2px #0e172f, 0 0 0 4px ${c}, 0 8px 18px -6px ${c}`
                          : 'inset 0 1px 1px rgba(255,255,255,.35), 0 4px 10px -4px rgba(0,0,0,.6)',
                      }}
                    >
                      {on && <Check size={18} strokeWidth={3} className="animate-pop text-white drop-shadow" />}
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <div className="divider" />

            <Field icon={<KeyRound size={20} />} label={t('joinCode')}>
              <input
                className="input !pl-12 tracking-[0.08em]"
                data-testid="join-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={t('joinCodePlaceholder')}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                autoComplete="off"
                enterKeyHint="go"
              />
            </Field>
          </div>
        </div>

        {error && (
          <div role="alert" className="flex animate-toast-in items-center gap-3 rounded-2xl border border-berry-400/40 bg-berry-700/50 px-4 py-3 text-[1rem] font-semibold text-white backdrop-blur">
            <AlertCircle size={22} className="shrink-0 text-berry-300" />
            {error}
          </div>
        )}

        <div style={rise(3)}>
          <button type="submit" className="btn-gold group !min-h-[4.25rem] w-full !rounded-[1.35rem] !text-[1.2rem] !text-[#1d1305]" disabled={busy} data-testid="join-submit">
            {busy ? (
              <>
                <Loader2 size={22} className="animate-spin" /> {t('joinBusy')}
              </>
            ) : (
              <>
                {t('joinButton')}
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-night-950/10 transition-transform group-active:translate-x-1">
                  <ArrowRight size={22} strokeWidth={2.5} />
                </span>
              </>
            )}
          </button>
        </div>

        {config.demo && (
          <div className="flex justify-center" style={rise(4)}>
            <span className="inline-flex max-w-[20rem] items-start gap-2 text-center text-[0.76rem] leading-snug text-fog">
              <FlaskConical size={14} className="mt-px shrink-0 text-gold-400" /> {t('demoModeNote')}
            </span>
          </div>
        )}
      </form>
    </div>
  )
}

function Field({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-[0.9rem] font-semibold text-mist">{label}</span>
      <span className="relative block">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gold-300/80">{icon}</span>
        {children}
      </span>
    </label>
  )
}
