import { useEffect, useRef } from 'react'
import type { MemoryTheme } from '../memories'

/**
 * A painted environment behind a memory when WebGL is unavailable:
 *  - moonGarden:   midnight garden, a moon, fireflies and lavender bokeh
 *  - goldenSunset: warm golden-hour sky, a low sun, golden dust rising
 *  - rainyLights:  soft rain, warm street-light bokeh and their reflections
 *
 * Performance: the sky is painted once per resize into an offscreen canvas; every bokeh colour
 * is a pre-rendered sprite. Each frame is then a handful of drawImage calls — no gradients are
 * created while animating. Capped at 30 fps, DPR capped, paused when hidden.
 */
export function AmbientBackdrop({ theme, calm, lite }: { theme: MemoryTheme; calm: boolean; lite: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let w = 0, h = 0, dpr = 1
    const sky = document.createElement('canvas')
    const sctx = sky.getContext('2d')!

    const paintSky = () => {
      sky.width = canvas.width; sky.height = canvas.height
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const g = sctx.createLinearGradient(0, 0, 0, h)
      if (theme === 'moonGarden') { g.addColorStop(0, '#0b0a2a'); g.addColorStop(0.55, '#2a0f4a'); g.addColorStop(1, '#120620') }
      else if (theme === 'goldenSunset') { g.addColorStop(0, '#3a1850'); g.addColorStop(0.45, '#c2577e'); g.addColorStop(0.75, '#ffb27a'); g.addColorStop(1, '#ffd9a0') }
      else { g.addColorStop(0, '#0a0b24'); g.addColorStop(0.6, '#231342'); g.addColorStop(1, '#2b1630') }
      sctx.fillStyle = g
      sctx.fillRect(0, 0, w, h)
      const [lx, ly, lr, col] = theme === 'moonGarden' ? [w * 0.2, h * 0.18, Math.max(w, h) * 0.35, '230,225,255']
        : theme === 'goldenSunset' ? [w * 0.5, h * 0.92, Math.max(w, h) * 0.6, '255,220,160'] : [w * 0.8, h * 0.1, Math.max(w, h) * 0.3, '255,190,120']
      const rg = sctx.createRadialGradient(lx, ly, 0, lx, ly, lr)
      rg.addColorStop(0, `rgba(${col},0.5)`); rg.addColorStop(0.15, `rgba(${col},0.18)`); rg.addColorStop(1, `rgba(${col},0)`)
      sctx.fillStyle = rg
      sctx.fillRect(0, 0, w, h)
      if (theme === 'moonGarden') { sctx.fillStyle = 'rgba(245,240,255,0.85)'; sctx.beginPath(); sctx.arc(lx, ly, Math.min(w, h) * 0.045, 0, Math.PI * 2); sctx.fill() }
      if (theme === 'rainyLights') {
        const rgnd = sctx.createLinearGradient(0, h * 0.78, 0, h)
        rgnd.addColorStop(0, 'rgba(255,180,110,0)'); rgnd.addColorStop(1, 'rgba(255,170,120,0.12)')
        sctx.fillStyle = rgnd
        sctx.fillRect(0, h * 0.78, w, h * 0.22)
      }
    }

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.5)
      w = canvas.clientWidth; h = canvas.clientHeight
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      paintSky()
    }
    resize()
    window.addEventListener('resize', resize)

    const sprites = new Map<string, HTMLCanvasElement>()
    const sprite = (hue: string) => {
      let s = sprites.get(hue)
      if (!s) {
        s = document.createElement('canvas')
        s.width = s.height = 64
        const c = s.getContext('2d')!
        const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
        g.addColorStop(0, `rgba(${hue},1)`); g.addColorStop(0.7, `rgba(${hue},0.6)`); g.addColorStop(1, `rgba(${hue},0)`)
        c.fillStyle = g
        c.fillRect(0, 0, 64, 64)
        sprites.set(hue, s)
      }
      return s
    }

    const rnd = Math.random
    const density = (lite ? 0.5 : 1) * (calm ? 0.4 : 1)
    type P = { x: number; y: number; r: number; vx: number; vy: number; a: number; s: number; img: HTMLCanvasElement; hue: string }
    const make = (n: number, f: () => Omit<P, 'img'>) => Array.from({ length: Math.round(n * density) }, () => { const p = f(); return { ...p, img: sprite(p.hue) } })
    const bokeh = make(theme === 'rainyLights' ? 18 : 14, () => ({
      x: rnd(), y: theme === 'rainyLights' ? 0.15 + rnd() * 0.5 : rnd(), r: 20 + rnd() * 60, vx: (rnd() - 0.5) * 0.004, vy: (rnd() - 0.5) * 0.003, a: 0.05 + rnd() * 0.12, s: rnd() * 10,
      hue: theme === 'goldenSunset' ? (rnd() < 0.6 ? '255,200,130' : '255,150,170') : theme === 'rainyLights' ? (rnd() < 0.7 ? '255,190,110' : '255,140,190') : (rnd() < 0.5 ? '200,184,255' : '255,179,224'),
    }))
    const motes = make(theme === 'rainyLights' ? 0 : 70, () => ({
      x: rnd(), y: rnd(), r: 0.8 + rnd() * 2.2, vx: (rnd() - 0.5) * 0.02, vy: theme === 'goldenSunset' ? -0.01 - rnd() * 0.02 : (rnd() - 0.5) * 0.015, a: 0.4 + rnd() * 0.6, s: rnd() * 10,
      hue: theme === 'goldenSunset' ? '255,215,150' : rnd() < 0.7 ? '255,226,150' : '210,200,255',
    }))
    const rain = theme === 'rainyLights' ? Array.from({ length: Math.round(160 * density) }, () => ({ x: rnd(), y: rnd(), len: 10 + rnd() * 18, vy: 0.9 + rnd() * 0.6 })) : []

    let raf = 0
    let last = performance.now()
    let acc = 0
    let running = true
    const frame = (now: number) => {
      if (!running) return
      raf = requestAnimationFrame(frame)
      acc += now - last
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (acc < 33) return // ~30 fps is plenty for slow ambient motion
      acc = 0
      const t = now / 1000
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.drawImage(sky, 0, 0)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.globalCompositeOperation = 'lighter'
      for (const b of bokeh) {
        b.x += b.vx * dt * 2; b.y += b.vy * dt * 2
        if (b.x < -0.1) b.x = 1.1; if (b.x > 1.1) b.x = -0.1; if (b.y < -0.1) b.y = 1.1; if (b.y > 1.1) b.y = -0.1
        ctx.globalAlpha = b.a * (0.7 + 0.3 * Math.sin(t * 0.6 + b.s))
        const x = b.x * w, y = b.y * h
        ctx.drawImage(b.img, x - b.r, y - b.r, b.r * 2, b.r * 2)
        if (theme === 'rainyLights') {
          ctx.globalAlpha *= 0.35
          const ry = h * 0.9 + (h * 0.8 - y) * -0.35
          ctx.drawImage(b.img, x - b.r * 0.8, ry - b.r * 0.25, b.r * 1.6, b.r * 0.5)
        }
      }
      for (const m of motes) {
        m.x += m.vx * dt * 2 + Math.sin(t * 0.5 + m.s) * 0.0008; m.y += m.vy * dt * 2
        if (m.y < -0.02) m.y = 1.02; if (m.y > 1.02) m.y = -0.02; if (m.x < -0.02) m.x = 1.02; if (m.x > 1.02) m.x = -0.02
        ctx.globalAlpha = m.a * (0.5 + 0.5 * Math.sin(t * (1.2 + m.s * 0.2) + m.s))
        ctx.drawImage(m.img, m.x * w - m.r * 2, m.y * h - m.r * 2, m.r * 4, m.r * 4)
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
      if (rain.length) {
        ctx.strokeStyle = 'rgba(210,210,255,0.18)'
        ctx.lineWidth = 1
        ctx.beginPath()
        for (const r of rain) {
          r.x -= 0.06 * dt * 2; r.y += r.vy * dt * 2
          if (r.y > 1.05) { r.y = -0.05; r.x = rnd() * 1.1 }
          ctx.moveTo(r.x * w, r.y * h); ctx.lineTo(r.x * w - 1.2, r.y * h + r.len)
        }
        ctx.stroke()
      }
    }
    raf = requestAnimationFrame(frame)
    const onVis = () => {
      if (document.visibilityState === 'hidden') { running = false; cancelAnimationFrame(raf) }
      else if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame) }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => { running = false; cancelAnimationFrame(raf); window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', onVis) }
  }, [theme, calm, lite])
  return <canvas ref={ref} className="viewer__backdrop" aria-hidden="true" />
}
