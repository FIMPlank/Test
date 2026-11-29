// Renders the app icon SVG into PNGs with the pre-installed Playwright Chromium.
// Usage: npm run icons
import { createRequire } from 'node:module'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const root = join(dirname(fileURLToPath(import.meta.url)), '..')

/** Frauenkirche twin towers in metallic gold under a Christmas star, on midnight. pad = safe-zone for maskable */
function tower(x) {
  // body + "Welsche Haube" dome + lantern + ball
  return `<path d="M${x} 430 V250 C${x} 205 ${x + 22} 190 ${x + 37} 182 C${x + 52} 190 ${x + 74} 205 ${x + 74} 250 V430 Z"/>
    <rect x="${x - 6}" y="250" width="86" height="10" rx="3"/>
    <rect x="${x + 31}" y="152" width="12" height="32" rx="3"/>
    <circle cx="${x + 37}" cy="142" r="9"/>`
}
function iconSvg({ pad = 0, rounded = true } = {}) {
  const s = 512
  const inner = s - pad * 2
  const k = inner / 512
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" width="${s}" height="${s}">
  <defs>
    <radialGradient id="bg" cx="50%" cy="22%" r="85%">
      <stop offset="0" stop-color="#1b2850"/><stop offset=".55" stop-color="#0a1124"/><stop offset="1" stop-color="#04070f"/>
    </radialGradient>
    <radialGradient id="halo" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#f8d98a" stop-opacity=".55"/><stop offset="1" stop-color="#f8d98a" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff1c4"/><stop offset=".35" stop-color="#f3cf72"/><stop offset=".7" stop-color="#e0a93a"/><stop offset="1" stop-color="#b9842a"/>
    </linearGradient>
    <linearGradient id="ground" x1="0" x2="1">
      <stop offset="0" stop-color="#f0c460" stop-opacity="0"/><stop offset=".5" stop-color="#f0c460" stop-opacity=".9"/><stop offset="1" stop-color="#f0c460" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="${s}" height="${s}" rx="${rounded ? 114 : 0}" fill="url(#bg)"/>
  <g transform="translate(${pad} ${pad}) scale(${k})">
    <circle cx="256" cy="84" r="78" fill="url(#halo)"/>
    <path d="M256 30 L265 72 L304 84 L265 96 L256 138 L247 96 L208 84 L247 72 Z" fill="url(#gold)"/>
    <path d="M256 60 L262 78 L280 84 L262 90 L256 108 L250 90 L232 84 L250 78 Z" fill="#fff8e1" opacity=".9" transform="rotate(45 256 84)"/>
    <g fill="url(#gold)">
      ${tower(166)}
      ${tower(272)}
      <path d="M240 430 V318 L256 300 L272 318 V430 Z"/>
    </g>
    <g fill="#0a1124">
      <rect x="196" y="270" width="14" height="40" rx="7"/><rect x="302" y="270" width="14" height="40" rx="7"/>
      <rect x="196" y="340" width="14" height="40" rx="7"/><rect x="302" y="340" width="14" height="40" rx="7"/>
    </g>
    <g fill="#ffcf6b">
      <rect x="199" y="344" width="8" height="33" rx="4" opacity=".95"/><rect x="305" y="274" width="8" height="33" rx="4" opacity=".95"/>
    </g>
    <rect x="96" y="428" width="320" height="5" rx="2.5" fill="url(#ground)"/>
    <g fill="#fff" opacity=".5"><circle cx="92" cy="150" r="3.5"/><circle cx="420" cy="120" r="3"/><circle cx="404" cy="250" r="2.5"/><circle cx="110" cy="300" r="2.5"/></g>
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
