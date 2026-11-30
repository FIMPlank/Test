// End-to-end test in DEMO mode: two users in two tabs of one browser
// (demo backend = localStorage + BroadcastChannel; session per tab).
// Geolocation is mocked per page so each user can stand somewhere else.
//
//   npm run build && npx vite preview --port 4173 &   (or npm run dev)
//   BASE_URL=http://localhost:4173 node tests/e2e.mjs
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const BASE = process.env.BASE_URL || 'http://localhost:4173'
const OUT = new URL('./out/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })

const STOP1 = { lat: 48.1527, lng: 11.592 } // Chinesischer Turm
const FAR = { lat: 48.16, lng: 11.6 }

const results = []
async function step(name, fn) {
  const t0 = Date.now()
  try {
    await fn()
    results.push({ name, ok: true, ms: Date.now() - t0 })
    console.log(`✅ ${name}`)
  } catch (e) {
    results.push({ name, ok: false, error: String(e?.message ?? e).split('\n')[0] })
    console.log(`❌ ${name}\n   ${String(e?.message ?? e).split('\n').slice(0, 3).join('\n   ')}`)
  }
}

// controllable geolocation mock: window.__setGeo(lat, lng, accuracy)
const geoMock = () => {
  const watchers = new Map()
  let id = 0
  let pos = null
  const emit = () => pos && watchers.forEach((w) => w(pos))
  window.__setGeo = (lat, lng, accuracy = 10) => {
    pos = { coords: { latitude: lat, longitude: lng, accuracy, altitude: null, altitudeAccuracy: null, heading: null, speed: null }, timestamp: Date.now() }
    emit()
  }
  const geo = {
    getCurrentPosition: (ok) => pos && setTimeout(() => ok(pos), 10),
    watchPosition: (ok) => {
      watchers.set(++id, ok)
      if (pos) setTimeout(() => ok(pos), 10)
      return id
    },
    clearWatch: (i) => watchers.delete(i),
  }
  Object.defineProperty(navigator, 'geolocation', { value: geo, configurable: true })
}

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
await ctx.addInitScript(geoMock)
const A = await ctx.newPage()
const B = await ctx.newPage()
const errors = []
for (const [n, p] of [['A', A], ['B', B]]) {
  p.on('pageerror', (e) => errors.push(`${n}: ${e.message}`))
  p.on('console', (m) => m.type() === 'error' && !/tile|routing|Failed to load resource/i.test(m.text()) && errors.push(`${n} console: ${m.text()}`))
}

async function join(p, name, code = 'gluehwein') {
  await p.goto(BASE)
  await p.getByTestId('join-name').fill(name)
  await p.getByTestId('join-code').fill(code)
  await p.getByTestId('join-submit').click()
}

await step('wrong group code is rejected', async () => {
  await join(A, 'Mallory', 'falsch')
  await A.getByText(/Falscher Gruppencode/).waitFor({ timeout: 5000 })
})

await step('two users join', async () => {
  await join(A, 'Anna')
  await A.getByTestId('tab-map').waitFor({ timeout: 8000 })
  await join(B, 'Ben')
  await B.getByTestId('tab-map').waitFor({ timeout: 8000 })
  await A.screenshot({ path: OUT + '01-map-A.png' })
})

await step('auto check-in when A walks into stop 1 radius (toast)', async () => {
  await A.evaluate(([lat, lng]) => window.__setGeo(lat + 0.0012, lng, 10), [STOP1.lat, STOP1.lng]) // ~130 m away
  await A.waitForTimeout(800)
  await A.evaluate(([lat, lng]) => window.__setGeo(lat, lng, 10), [STOP1.lat, STOP1.lng])
  await A.evaluate(([lat, lng]) => window.__setGeo(lat + 0.0001, lng, 10), [STOP1.lat, STOP1.lng])
  await A.getByText(/Eingecheckt: Chinesischer Turm/).first().waitFor({ timeout: 6000 })
  await A.screenshot({ path: OUT + '02-checkin-toast.png' })
})

await step('B sees A on the live map', async () => {
  await B.evaluate(([lat, lng]) => window.__setGeo(lat, lng, 15), [FAR.lat, FAR.lng])
  await B.locator('.leaflet-marker-pane').getByText('Anna').first().waitFor({ timeout: 8000 })
  await B.screenshot({ path: OUT + '03-map-B-sees-A.png' })
})

await step('A ticks Glühwein @ stop 2 → B group grid updates live', async () => {
  await A.getByTestId('tab-checklist').click()
  await A.getByTestId('checklist-gluehwein-2').click()
  await B.getByTestId('tab-group').click()
  const grid = B.getByTestId('group-grid')
  await grid.waitFor()
  // Anna: check-in (1) + Glühwein (2) = 3 points, visible on B's leaderboard
  await B.getByTestId('leaderboard').getByText(/3\s*Pkt/).first().waitFor({ timeout: 6000 })
  await B.waitForFunction(() => document.querySelector('[data-testid="group-grid"]')?.textContent.includes('🍷'), null, { timeout: 6000 })
  await B.screenshot({ path: OUT + '04-group-B.png', fullPage: true })
  await A.screenshot({ path: OUT + '05-checklist-A.png', fullPage: true })
})

await step('A logs a treat → progress 1/4', async () => {
  await A.getByTestId('treat-input').fill('Lebkuchen')
  await A.getByTestId('treat-add').click()
  await A.getByTestId('treats-progress').getByText(/1\s*\/\s*4/).first().waitFor({ timeout: 4000 })
})

await step('B hits "I\'m lost" → A gets regroup alert', async () => {
  await B.getByTestId('tab-map').click()
  const btn = B.getByTestId('btn-regroup')
  await btn.click()
  await B.waitForTimeout(300)
  // the button asks for confirmation with a second tap
  if (await btn.isVisible()) await btn.click().catch(() => {})
  await A.getByText(/Ben hat sich verlaufen/).first().waitFor({ timeout: 8000 })
  await A.screenshot({ path: OUT + '06-regroup-alert-A.png' })
})

await step('A uploads a photo → appears in B gallery', async () => {
  // make a test JPEG via canvas
  const jpeg = await A.evaluate(async () => {
    const c = document.createElement('canvas')
    c.width = 2400; c.height = 1800
    const g = c.getContext('2d')
    const grd = g.createLinearGradient(0, 0, 2400, 1800)
    grd.addColorStop(0, '#c1121f'); grd.addColorStop(1, '#f5b82e')
    g.fillStyle = grd; g.fillRect(0, 0, 2400, 1800)
    g.fillStyle = '#fff'; g.font = 'bold 300px serif'; g.fillText('Prost!', 600, 1000)
    const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9))
    return Array.from(new Uint8Array(await b.arrayBuffer()))
  })
  writeFileSync(OUT + 'test.jpg', Buffer.from(jpeg))
  await A.getByTestId('tab-photos').click()
  await A.getByTestId('camera-input').setInputFiles(OUT + 'test.jpg')
  await A.getByTestId('photo-grid').locator('img').first().waitFor({ timeout: 10000 })
  await B.getByTestId('tab-photos').click()
  await B.getByTestId('photo-grid').locator('img').first().waitFor({ timeout: 10000 })
  await B.getByTestId('photo-grid').locator('img').first().click()
  await B.getByTestId('photo-viewer').waitFor({ timeout: 4000 })
  await B.screenshot({ path: OUT + '07-viewer-B.png' })
  await B.keyboard.press('Escape')
  await A.screenshot({ path: OUT + '08-photos-A.png' })
})

await step('offline indicator appears', async () => {
  await ctx.setOffline(true)
  await A.getByTestId('offline-banner').waitFor({ timeout: 4000 })
  await ctx.setOffline(false)
})

await step('pausing location sharing removes A from B map', async () => {
  await A.getByTestId('tab-map').click()
  await A.getByTestId('sharing-chip').click()
  await A.getByTestId('toggle-sharing').click()
  await A.keyboard.press('Escape')
  await B.getByTestId('tab-map').click()
  await B.waitForFunction(() => !document.querySelector('.leaflet-marker-pane')?.textContent?.includes('Anna'), null, { timeout: 6000 })
})

await step('session survives reload', async () => {
  await A.reload()
  await A.getByTestId('tab-map').waitFor({ timeout: 8000 })
})

await step('no uncaught page errors', async () => {
  if (errors.length) throw new Error(errors.slice(0, 5).join(' | '))
})

await browser.close()
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} passed. Screenshots in ${OUT}`)
process.exit(failed.length ? 1 : 0)
