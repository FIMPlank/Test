import { useEffect, useRef } from 'react'

/**
 * Refined ambient snowfall: three depth layers (far = tiny & slow, near = larger, soft & a touch faster)
 * plus a few faint warm "market light" bokeh specks drifting upward. Very low opacity so text stays
 * crisp. Sprites are pre-rendered once; ≤ 56 particles; pauses when hidden; off for reduced motion.
 */
type P = { x: number; y: number; r: number; vy: number; vx: number; phase: number; amp: number; a: number; layer: number }

function sprite(radius: number, inner: string, outer: string, blur: number) {
  const s = Math.ceil((radius + blur) * 2)
  const c = document.createElement('canvas')
  c.width = c.height = s * 2
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(s, s, 0, s, s, s)
  grd.addColorStop(0, inner)
  grd.addColorStop(Math.max(0.05, radius / (radius + blur)) * 0.6, inner)
  grd.addColorStop(1, outer)
  g.fillStyle = grd
  g.beginPath()
  g.arc(s, s, s, 0, Math.PI * 2)
  g.fill()
  return c
}

export function Snowfall() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    let w = 0
    let h = 0
    const resize = () => {
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()

    const flakeSprite = sprite(2, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)', 3)
    const bokehSprite = sprite(6, 'rgba(255,214,140,0.9)', 'rgba(240,196,96,0)', 14)

    // layer: 0 far, 1 mid, 2 near
    const LAYERS = [
      { n: 22, r: [0.6, 1.1], vy: [0.18, 0.3], a: [0.18, 0.32], amp: 0.15 },
      { n: 16, r: [1.1, 1.8], vy: [0.3, 0.5], a: [0.22, 0.38], amp: 0.28 },
      { n: 10, r: [2.0, 3.2], vy: [0.5, 0.8], a: [0.16, 0.28], amp: 0.45 },
    ]
    const rnd = (a: number, b: number) => a + Math.random() * (b - a)
    const flakes: P[] = []
    LAYERS.forEach((L, layer) => {
      for (let i = 0; i < L.n; i++)
        flakes.push({ x: Math.random() * w, y: Math.random() * h, r: rnd(L.r[0], L.r[1]), vy: rnd(L.vy[0], L.vy[1]), vx: rnd(-0.06, 0.06), phase: Math.random() * 6.28, amp: L.amp, a: rnd(L.a[0], L.a[1]), layer })
    })
    const bokeh: P[] = Array.from({ length: 8 }, () => ({ x: Math.random() * w, y: Math.random() * h, r: rnd(10, 26), vy: -rnd(0.04, 0.1), vx: rnd(-0.03, 0.03), phase: Math.random() * 6.28, amp: 0.1, a: rnd(0.035, 0.07), layer: -1 }))

    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(50, now - last) / 16.7
      last = now
      ctx.clearRect(0, 0, w, h)
      // bokeh (behind)
      for (const b of bokeh) {
        b.y += b.vy * dt
        b.phase += 0.004 * dt
        b.x += b.vx * dt + Math.sin(b.phase) * 0.08 * dt
        if (b.y < -40) {
          b.y = h + 40
          b.x = Math.random() * w
        }
        const pulse = 0.75 + 0.25 * Math.sin(b.phase * 3)
        ctx.globalAlpha = b.a * pulse
        const d = b.r * 2.6
        ctx.drawImage(bokehSprite, b.x - d / 2, b.y - d / 2, d, d)
      }
      // snow
      for (const f of flakes) {
        f.y += f.vy * dt
        f.phase += 0.012 * dt
        f.x += f.vx * dt + Math.sin(f.phase) * f.amp * dt
        if (f.y > h + 8) {
          f.y = -8
          f.x = Math.random() * w
        }
        if (f.x < -8) f.x = w + 8
        else if (f.x > w + 8) f.x = -8
        ctx.globalAlpha = f.a
        const d = f.r * (f.layer === 2 ? 4.2 : 3.2)
        ctx.drawImage(flakeSprite, f.x - d / 2, f.y - d / 2, d, d)
      }
      ctx.globalAlpha = 1
      raf = requestAnimationFrame(tick)
    }
    const start = () => {
      cancelAnimationFrame(raf)
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }
    const onVis = () => (document.hidden ? cancelAnimationFrame(raf) : start())
    start()
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[1] h-full w-full" />
}
