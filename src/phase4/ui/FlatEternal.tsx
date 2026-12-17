import { useEffect, useMemo, useRef } from 'react'
import { heartOutline } from '../../phase3/three/shapes'
import { useEternal } from '../eternalStore'
import { fx4, hooks4, wish } from '../fx4'
import { heartMemories } from '../content'

/** Heart outline as an SVG path in a 0..100 box (the same curve as the 3D constellation). */
function heartPathD(cx: number, cy: number, r: number) {
  let d = ''
  const v = { x: 0, y: 0 }
  for (let i = 0; i <= 96; i++) {
    const p = heartOutline((i / 96) * Math.PI * 2)
    v.x = cx + p.x * r
    v.y = cy - p.y * r
    d += `${i ? 'L' : 'M'}${v.x.toFixed(2)},${v.y.toFixed(2)}`
  }
  return `${d}Z`
}

// the wish tree in 2D: branch strokes and the stars that hang from them (in a 400×400 box)
const BRANCHES = [
  'M200,392 C198,340 204,300 200,250', 'M200,250 C180,220 150,200 120,170', 'M200,250 C222,222 252,204 282,172',
  'M200,262 C196,220 202,180 200,140', 'M120,170 C104,150 92,132 80,110', 'M120,170 C132,140 140,122 146,96',
  'M282,172 C298,150 310,132 322,110', 'M282,172 C268,140 260,122 254,96', 'M200,140 C186,118 176,100 170,76', 'M200,140 C214,118 226,100 232,76',
]
const WISH_STARS: [number, number][] = [[80, 120], [146, 106], [170, 86], [232, 86], [254, 106], [322, 120], [112, 160], [290, 160], [200, 150]]
const TWINKLES: [number, number][] = [[96, 140], [130, 120], [160, 130], [188, 100], [214, 104], [240, 130], [270, 120], [304, 140], [150, 160], [252, 160], [108, 96], [292, 96], [200, 120], [180, 170], [222, 170]]

/**
 * Phase 4 without WebGL: the same flow drawn in 2D. Night turns to dawn (--dawn), the heart
 * appears with the photographs (--heart, --photos), the tree's stars light (--tree), her star
 * flies and draws the heart (--trace) and her name appears (--name), all from CSS variables.
 */
export function FlatEternal({ calm }: { calm: boolean }) {
  const scene = useEternal((s) => s.scene)
  const wished = useEternal((s) => s.wished)
  const memories = useMemo(() => heartMemories(7), [])
  const starRefs = useRef<(SVGGElement | null)[]>([])
  const flyer = useRef<HTMLDivElement>(null)
  const heartD = useMemo(() => heartPathD(50, 50, 30), [])

  // a tap chooses the star nearest to it
  useEffect(() => {
    hooks4.pick = (x, y) => {
      let best = 0
      let bestD = Infinity
      starRefs.current.forEach((el, i) => {
        if (!el) return
        const r = el.getBoundingClientRect()
        const d = (r.left + r.width / 2 - x) ** 2 + (r.top + r.height / 2 - y) ** 2
        if (d < bestD) { bestD = d; best = i }
      })
      wish.index = best
      return best
    }
    return () => { hooks4.pick = null }
  }, [])

  // the chosen star's flight, drawn as a glowing point over everything
  useEffect(() => {
    if (wished < 0) return
    const start = starRefs.current[wished]?.getBoundingClientRect()
    let raf = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const el = flyer.current
      if (!el || !start) return
      const f = fx4.flight
      const w = window.innerWidth, h = window.innerHeight
      const sx = start.left + start.width / 2, sy = start.top + start.height / 2
      let x = sx, y = sy, s = 1
      if (f <= 1) { y = sy - f * 18 }
      else if (f <= 2) { const k = f - 1; x = sx + (w / 2 - sx) * k; y = sy - 18 + (h * 0.55 - sy + 18) * k; s = 1 + k * 2.2 }
      else if (f <= 3) { const k = f - 2; x = w / 2; y = h * 0.55 + (h * 0.2 - h * 0.55) * k; s = 3.2 - k * 2.2 }
      else { x = w / 2; y = h * 0.2; s = 1 }
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${s.toFixed(3)})`
      el.style.opacity = f > 0 && f < 3.98 ? '1' : '0'
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [wished])

  const showHeart = scene === 'heart' || scene === 'message'
  return (
    <div className={`flat-eternal flat-eternal--${scene} ${calm ? 'flat-eternal--calm' : ''}`} aria-hidden="true">
      <div className="fe-sky" />
      <div className="fe-sun" />
      <div className="fe-mist" />
      {showHeart && (
        <div className="fe-heart">
          <svg viewBox="0 0 100 100" className="fe-heart__glass">
            <defs>
              <radialGradient id="fe-glass" cx="50%" cy="45%" r="60%">
                <stop offset="0" stopColor="#ffd6ea" stopOpacity="0.55" />
                <stop offset="0.6" stopColor="#ff8fc0" stopOpacity="0.18" />
                <stop offset="1" stopColor="#c9a0ff" stopOpacity="0.5" />
              </radialGradient>
            </defs>
            <path d={heartD} fill="url(#fe-glass)" stroke="#ffe2b0" strokeWidth="0.8" />
          </svg>
          <div className="fe-heart__photos">
            {memories.map((m, i) => (
              <img key={m.id} src={m.frame} alt="" loading="lazy" decoding="async" className="fe-heart__photo" style={{ ['--i' as string]: i, ['--n' as string]: memories.length }} />
            ))}
          </div>
        </div>
      )}
      {(scene === 'wish' || scene === 'reveal') && (
        <svg viewBox="0 0 400 400" className="fe-tree">
          <path d={heartPathD(200, 190, 175)} className="fe-tree__const" pathLength={1} />
          <g className="fe-tree__branches">{BRANCHES.map((d, i) => <path key={i} d={d} />)}</g>
          <g className="fe-tree__twinkles">{TWINKLES.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2.4} style={{ animationDelay: `${(i * 0.37) % 2}s` }} />)}</g>
          {WISH_STARS.map(([x, y], i) => (
            <g key={i} ref={(el) => { starRefs.current[i] = el }} className={`fe-tree__star ${wished === i ? 'is-chosen' : ''}`} transform={`translate(${x} ${y})`}>
              <path d="M0,-9 L2,-2 L9,0 L2,2 L0,9 L-2,2 L-9,0 L-2,-2 Z" />
            </g>
          ))}
        </svg>
      )}
      {scene === 'reveal' && <p className="fe-name">HARSU <span>❤️</span></p>}
      <div ref={flyer} className="fe-flyer" />
    </div>
  )
}
