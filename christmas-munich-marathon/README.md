# 🎄 Christmas Munich Marathon

A mobile-first PWA for a Glühwein crawl through Munich's Christmas markets. It has a live map
of the route and of everyone in the group, a per-person checklist synced live, auto check-in by
GPS, an "I'm lost" button, and a shared photo gallery. UI is German (English switchable).
Buttons are big enough to use with gloves.

**Stack:** React + Vite + TypeScript + Tailwind v4 · Leaflet + OpenStreetMap tiles (no API key, darkened with a CSS filter) · Supabase (Auth,
Postgres, Realtime, Storage) · vite-plugin-pwa.

## Quick start (demo mode, no backend)

```bash
cd christmas-munich-marathon
npm install
npm run dev            # http://localhost:5173  → group code: gluehwein
```

If no Supabase keys are set, the app runs in **demo mode**. The data stays in this browser
(localStorage + IndexedDB) and syncs between tabs. **Each tab is its own user**, so two tabs give
you two users for testing realtime.

## Setup with Supabase

1. **Create a project** at supabase.com (region `eu-central-1` = Frankfurt is closest).
2. **Enable anonymous sign-ins:** Dashboard → Authentication → Sign In / Providers →
   *Allow anonymous sign-ins* = on. (Recommended: also turn on CAPTCHA/Turnstile under
   Authentication → Attack Protection, because anonymous sign-up is otherwise open.)
3. **Apply the migrations.** Either use the CLI:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-ref>
   npx supabase db push
   ```
   or paste each file from `supabase/migrations/` into Dashboard → SQL Editor and run them in order:
   `…01_schema.sql` → `…02_storage.sql` → `…03_seed_stops.sql`.
4. **Set the group code.** Open `supabase/set_group_code.sql`, put in your code and run it in the
   SQL editor. Until you do this, nobody can join.
5. **Expose the `marathon` schema:** Dashboard → Project Settings → Data API → *Exposed schemas* →
   add `marathon` → Save. All app tables live in their own `marathon` schema (plus `marathon_private`
   for the group code) and the photos in a `marathon-photos` bucket, so the app stays separate from
   anything else in the same Supabase project. Without this step the app gets "schema must be one of …" errors.
6. **Check Realtime:** Dashboard → Database → Publications → `supabase_realtime` should list
   `marathon.profiles`, `marathon.checklist_entries`, `marathon.locations` and `marathon.photos`. The migration adds them.
7. **Create `.env`** (it is gitignored, so never commit it):
   ```bash
   cp .env.example .env
   # VITE_SUPABASE_URL=https://<ref>.supabase.co
   # VITE_SUPABASE_ANON_KEY=<anon / publishable key>   ← never the service-role key
   ```
8. `npm run dev` and join with your group code.

### Group code: why it lives in Postgres, not in an env var

Every `VITE_*` variable is compiled into the public JS bundle, so a code stored there is readable
by anyone who opens the site. Instead, the code sits in `marathon_private.settings`, a table no client can
read. Joining calls the `cmm_join_group()` RPC, which checks the code on the server and only then
creates your `profiles` row. Every RLS policy requires `cmm_is_member()` (= you have a profile). A
random person who signs in anonymously therefore sees nothing and can write nothing.
`VITE_DEMO_GROUP_CODE` is only used in demo mode.

### Security model (RLS)

| table | read | write |
|---|---|---|
| profiles | members | insert only via `cmm_join_group()`, update own |
| stops | members | — (seeded by migration) |
| checklist_entries | members | insert/delete own (`user_id = auth.uid()`) |
| locations | members | upsert/delete own row |
| photos | members | insert/delete own |
| storage `marathon-photos` (private) | members (signed URLs) | only under `<own uid>/…` |

### TypeScript types

`src/lib/database.types.ts` is written to match the migrations. To regenerate it from the live
schema:
```bash
npx supabase gen types typescript --project-id <your-ref> --schema marathon > src/lib/database.types.ts
```

## Environment variables

| var | needed | what |
|---|---|---|
| `VITE_SUPABASE_URL` | prod | `https://<ref>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | prod | anon/publishable key (public by design, protected by RLS) |
| `VITE_DEMO_GROUP_CODE` | no | demo-mode join code (default `gluehwein`) |

## Deployment (HTTPS is required for GPS and camera)

**Vercel:** New Project → import the repo → *Root Directory* = `christmas-munich-marathon` →
Framework = Vite → add the two env vars → Deploy. `vercel.json` handles the SPA fallback and
service-worker caching.

**Netlify:** New site from Git. `netlify.toml` sets base, build and publish. Add the env vars
under Site settings → Environment variables.

Then open the URL on your phone and install it: iPhone: Share → *Add to Home Screen* ·
Android: ⋮ → *Install app*.

## Tests

```bash
npm run typecheck
npm run test:db        # applies all migrations to a throwaway local Postgres 16 and checks the RLS rules
npm run build && (npx vite preview --port 4173 &) && npm run test:e2e
```
`tests/e2e.mjs` runs two users in two tabs (demo backend) with mocked, per-tab geolocation. It
covers: wrong group code, auto check-in toast, live map marker, live group grid, treats, "I'm lost"
alert, photo upload → other user's gallery, offline banner, pausing sharing, and reload
persistence. Screenshots go to `tests/out/`.

## Good to know

- **iPhone + background:** a web app can't send its location while it is in the background or
  the screen is locked. Keep the app open and turn on *Bildschirm anlassen* (Wake Lock) in the
  settings. Others see a "stale location" banner when your position is older than 10 minutes.
- **Walking route:** fetched once from the OSRM foot-routing server at `routing.openstreetmap.de`
  and cached on the device. If that fails (offline), it falls back to straight lines.
- **Photos** are compressed on the phone (max 1600 px, JPEG 0.8, which also strips EXIF/GPS).
  They go into an IndexedDB upload queue that survives reloads and retries with backoff, so a
  dead network at Marienplatz is fine.
- **Design system:** tokens and utilities are in `src/index.css`; the rules are in `src/DESIGN.md` (Fraunces + Inter, midnight glass, one gold accent, lucide icons, 56px+ tap targets).
- **Map tiles:** standard OpenStreetMap tiles (no key), darkened with a CSS filter (`.map-tiles-premium` in `src/index.css`). Fine for a group's light use under the OSM tile policy; cached on the phone for offline.
- **Strings:** all of them are in `src/i18n/strings.ts` (`de` + `en`). Switch language in the
  settings.
- **Stops:** in `supabase/migrations/…03_seed_stops.sql`, mirrored in `src/data/stops.ts`. Change
  a `radius_m` there if auto check-in triggers too early or too late.

---

## 📱 How to use it on the day (for the group)

1. Open the link, tap **Teilen → Zum Home-Bildschirm**, then start the app from your home screen.
2. Enter your name, pick an emoji and colour, type the **group code**, and allow location.
3. Keep the app **open** with *Bildschirm anlassen* on. That's how the others see where you are.
4. At every market, tick **🍷 Glühwein** (Kinderpunsch counts!) and log 4 treats over the whole tour. Arriving checks you in automatically.
5. Snap photos with the big 📸 button, and if you lose the group, hit **🆘 Ich hab mich verlaufen!**
