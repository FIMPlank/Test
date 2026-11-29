import { useState } from 'react'
import { useT } from '../i18n'
import { useApp } from '../store/appStore'
import { backend, BackendError } from '../lib/backend'
import { config } from '../config'
import { AVATAR_COLORS, AVATAR_EMOJIS } from '../data/avatars'
import { Avatar } from '../components/Avatar'
import { LANGS } from '../i18n/strings'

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
      setMe(profile)
    } catch (err) {
      if (err instanceof BackendError && err.code === 'bad_code') setError(t('joinBadCode'))
      else setError(t('joinError', { msg: (err as Error)?.message ?? String(err) }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative z-10 h-full overflow-y-auto" style={{ paddingTop: 'calc(var(--safe-top) + 16px)', paddingBottom: 'calc(var(--safe-bottom) + 24px)' }}>
      <form onSubmit={submit} className="mx-auto flex max-w-md flex-col gap-5 px-4">
        <div className="flex justify-end">
          <button
            type="button"
            className="chip !min-h-11 text-sm"
            onClick={() => setLang(lang === 'de' ? 'en' : 'de')}
          >
            🌐 {LANGS.find((l) => l.id !== lang)?.label}
          </button>
        </div>

        <div className="text-center">
          <div className="mb-3 flex justify-center">
            <Avatar profile={{ emoji, color, display_name: name || '?' }} size={104} ring />
          </div>
          <h1 className="font-display text-4xl font-bold text-gold-400">{t('joinTitle')}</h1>
          <p className="mt-1 text-base font-semibold uppercase tracking-widest text-berry-400">{t('appName')}</p>
          <p className="mt-3 text-lg text-white/85">{t('joinIntro')}</p>
        </div>

        <label className="flex flex-col gap-2">
          <span className="text-lg font-bold">{t('joinName')}</span>
          <input
            className="input"
            data-testid="join-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('joinNamePlaceholder')}
            maxLength={40}
            autoComplete="nickname"
            enterKeyHint="next"
          />
        </label>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-lg font-bold">{t('joinAvatar')}</legend>
          <div className="grid grid-cols-6 gap-2">
            {AVATAR_EMOJIS.map((e) => (
              <button
                type="button"
                key={e}
                aria-pressed={emoji === e}
                onClick={() => setEmoji(e)}
                className={`flex aspect-square min-h-14 items-center justify-center rounded-2xl border-[3px] text-3xl transition ${
                  emoji === e ? 'border-gold-400 bg-night-700' : 'border-transparent bg-night-800'
                }`}
              >
                {e}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-lg font-bold">{t('joinColor')}</legend>
          <div className="grid grid-cols-8 gap-2">
            {AVATAR_COLORS.map((c) => (
              <button
                type="button"
                key={c}
                aria-label={c}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
                className={`aspect-square min-h-11 rounded-full border-4 ${color === c ? 'scale-110 border-white' : 'border-night-700'}`}
                style={{ background: c }}
              />
            ))}
          </div>
        </fieldset>

        <label className="flex flex-col gap-2">
          <span className="text-lg font-bold">{t('joinCode')}</span>
          <input
            className="input tracking-wider"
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
        </label>

        {error && (
          <div role="alert" className="rounded-2xl border-2 border-berry-400 bg-berry-600 px-4 py-3 text-lg font-bold text-white">
            {error}
          </div>
        )}

        <button type="submit" className="btn-gold !min-h-16 w-full text-xl" disabled={busy} data-testid="join-submit">
          {busy ? t('joinBusy') : `${t('joinButton')} 🍷`}
        </button>

        {config.demo && <p className="rounded-2xl bg-night-800 px-4 py-3 text-center text-base text-gold-300">🧪 {t('demoModeNote')}</p>}
      </form>
    </div>
  )
}
