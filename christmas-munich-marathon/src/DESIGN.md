# Design system: "Midnight velvet & candle gold"

Premium, calm, night-friendly. Think Apple Wallet / Airbnb polish with a Christmas-market soul.
The tokens and utilities live in `src/index.css`. **Use them; don't invent new colours.**

## Principles
1. **One accent.** Gold (`btn-gold`, `chip-on`, `text-gold-gradient`, `ring-gold`) marks *the* primary
   action or the current/selected thing. Wine red is only for SOS/destructive actions. Pine green means done.
2. **Layered glass.** Content sits on `card` / `glass`; floating chrome (map controls, dock) uses `glass-strong`.
   Hairline borders (`border-white/10`), soft deep shadows, rounded 1.1–1.75rem. Never flat opaque boxes.
3. **Typography.** Titles use `font-display` (Fraunces, 600, tight leading); a screen title is ~2rem,
   a card title ~1.25–1.4rem. Put a small `eyebrow` label above section titles. Body text is Inter 17px.
   Secondary text is `text-mist`, tertiary `text-fog`. Numbers use `tnum`.
4. **Icons.** Use `lucide-react` for every UI icon (strokeWidth ~2, size 20–26). Use emoji ONLY for
   avatars and as a playful accent inside content (🍷 count, 🏁), never as button icons.
5. **Glove-sized.** Every tap target ≥ 56px tall (`btn` = 56px, `icon-btn` = 56px, chips 44px only in
   dense rows). Primary actions are 60–72px.
6. **Motion.** Use `pressable` on tappable custom elements. Entrances: `animate-fade-in`,
   `animate-toast-in`, `animate-pop` (checkmarks). Keep it subtle, and make sure reduced-motion is respected (global).
7. **Spacing.** Screen padding `px-4`, vertical rhythm `space-y-4`/`gap-4`. Screen content starts below
   the floating header: scroll screens are already padded by `--chrome-top`/`--chrome-bottom` in `App.tsx`.
   Absolutely positioned map controls must use `top: var(--chrome-top)` / `bottom: var(--chrome-bottom)`.
8. **Empty states** get an icon in a soft gold circle + a one-line display-font message.
9. **Haptics.** `navigator.vibrate?.(10)` on toggles and checks.

## Screen anatomy (scroll screens)
```
<section className="space-y-4 px-4 pb-6">
  <header className="px-1 pt-2">
    <div className="eyebrow">…</div>
    <h1 className="font-display text-[2rem] font-semibold leading-tight">…</h1>
  </header>
  <div className="card">…</div>
</section>
```
