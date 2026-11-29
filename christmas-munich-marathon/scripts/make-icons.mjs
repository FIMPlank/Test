// Renders the app icon SVG into PNGs with the pre-installed Playwright Chromium.
// Usage: npm run icons
import { createRequire } from 'node:module'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const root = join(dirname(fileURLToPath(import.meta.url)), '..')

/** steaming Glühwein mug under a gold star on night navy. pad = extra safe-zone for maskable */
function iconSvg({ pad = 0, rounded = true } = {}) {
  const s = 512
  const inner = s - pad * 2
  const k = inner / 512
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" width="${s}" height="${s}">
  <defs>
    <radialGradient id="bg" cx="50%" cy="35%" r="75%">
      <stop offset="0" stop-color="#1c2f63"/><stop offset="1" stop-color="#050b1a"/>
    </radialGradient>
    <linearGradient id="mug" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ff6b6b"/><stop offset="1" stop-color="#c1121f"/>
    </linearGradient>
  </defs>
  <rect width="${s}" height="${s}" rx="${rounded ? 112 : 0}" fill="url(#bg)"/>
  <g transform="translate(${pad} ${pad}) scale(${k})">
    <g fill="#fff" opacity="0.55">
      <circle cx="70" cy="90" r="6"/><circle cx="440" cy="70" r="5"/><circle cx="410" cy="200" r="4"/>
      <circle cx="96" cy="250" r="4"/><circle cx="460" cy="330" r="5"/><circle cx="52" cy="400" r="5"/>
    </g>
    <path d="M256 40 l22 46 50 6 -37 34 10 50 -45 -25 -45 25 10 -50 -37 -34 50 -6z" fill="#ffd45c" stroke="#f5b82e" stroke-width="6" stroke-linejoin="round"/>
    <g fill="none" stroke="#f4f7ff" stroke-width="12" stroke-linecap="round" opacity="0.85">
      <path d="M200 250 q-18 -22 0 -44 q18 -22 0 -44"/>
      <path d="M256 245 q-18 -22 0 -44 q18 -22 0 -44"/>
      <path d="M312 250 q-18 -22 0 -44 q18 -22 0 -44"/>
    </g>
    <path d="M150 270 h212 v120 a70 70 0 0 1 -70 70 h-72 a70 70 0 0 1 -70 -70z" fill="url(#mug)" stroke="#ffd45c" stroke-width="10"/>
    <path d="M362 300 h22 a44 44 0 0 1 0 88 h-22" fill="none" stroke="#ffd45c" stroke-width="18"/>
    <path d="M150 312 h212" stroke="#ffd45c" stroke-width="8"/>
    <path d="M196 372 q60 30 120 0" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" opacity="0.9"/>
    <circle cx="256" cy="345" r="9" fill="#ffd45c"/>
  </g>
</svg>`
}

mkdirSync(join(root, 'public/icons'), { recursive: true })
writeFileSync(join(root, 'public/favicon.svg'), iconSvg())

const targets = [
  { file: 'icon-192.png', size: 192, svg: iconSvg() },
  { file: 'icon-512.png', size: 512, svg: iconSvg() },
  { file: 'icon-maskable-512.png', size: 512, svg: iconSvg({ pad: 72, rounded: false }) },
  { file: 'apple-touch-icon.png', size: 180, svg: iconSvg({ pad: 24, rounded: false }) },
]

const browser = await chromium.launch()
const page = await browser.newPage()
for (const t of targets) {
  await page.setViewportSize({ width: t.size, height: t.size })
  const html = `<html><body style="margin:0;background:transparent">${t.svg.replace('width="512" height="512"', `width="${t.size}" height="${t.size}"`)}</body></html>`
  await page.setContent(html)
  await page.locator('svg').screenshot({ path: join(root, 'public/icons', t.file), omitBackground: true })
  console.log('wrote', t.file)
}
await browser.close()
