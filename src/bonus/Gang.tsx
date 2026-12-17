import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import '@fontsource/dancing-script/latin-600.css'
import { score } from '../phase2/audio/loveScore'
import { useSettings } from '../state/settingsStore'
import { ANOTHER, COLLAGE_LINES, EVIDENCE, GANG_PHOTOS, HAHA, INTRO_LINES, TITLE, photoSrc, type GangPhoto } from './content'
import { gang } from './gangStore'
import { loadGangTrack } from './gangTrack'
import './gang.css'

/**
 * BONUS CHAPTER — "HARSU & HER CRAZY GANG" 😂❤️
 *
 * A light 2D scrapbook over the final birthday screen (the 3D universe underneath stops drawing
 * while it is covered). One timer walks through the steps below; each photo has its own
 * entrance, caption bubble and stickers; tapping any photo opens it big with a "HAHAHA!".
 * The music never restarts: the same score moves into its Tamil love theme (or a licensed track,
 * if one has been added), and dips softly under the occasional pop, boing or giggle.
 */

// steps: 0-2 intro lines · 3 evidence · 4 title · 5-9 the photos · 10-15 the collage lines · 16 done
const PHOTO0 = 5
const COLLAGE = 10
const LAST_LINE = 15
const DONE = 16
const DURATION = [1700, 1700, 2500, 2300, 2900, 4600, 4600, 4600, 4600, 4600, 2100, 2900, 2400, 2500, 2100, 2700, 7500]

/** Scrapbook positions. Board: small cards waiting at the edges. Collage: the final arrangement
 *  (p = portrait screens, l = landscape). x, y in %, r in degrees, w = width in vmin (lw: vw). */
const SLOTS = [
  { x: 3, y: 4, r: -9, w: 22, px: 6, py: 9, pr: -7, pw: 31, lx: 4, ly: 6, lr: -7, lw: 10 },
  { x: 66, y: 3, r: 7, w: 30, px: 44, py: 5, pr: 6, pw: 48, lx: 18, ly: 12, lr: 5, lw: 18 },
  { x: 4, y: 70, r: 6, w: 30, px: 22, py: 30, pr: -4, pw: 54, lx: 40, ly: 4, lr: -4, lw: 18 },
  { x: 72, y: 66, r: -6, w: 22, px: 5, py: 42, pr: 5, pw: 30, lx: 63, ly: 9, lr: 6, lw: 10 },
  { x: 40, y: 80, r: 3, w: 18, px: 64, py: 40, pr: -6, pw: 30, lx: 82, ly: 4, lr: -5, lw: 10 },
]

/** Emoji keep their own colours inside gradient-filled text. */
const EMOJI = /(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)/u
function Text({ children }: { children: string }) {
  return <>{children.split(EMOJI).map((part, i) => (i % 2 ? <span key={i} className="gang-emoji">{part}</span> : part))}</>
}

function Pic({ p, size, className }: { p: GangPhoto; size: '720' | '1080' | 'thumb'; className?: string }) {
  return (
    <img
      className={className}
      src={photoSrc(p.n, size)}
      width={p.w}
      height={p.h}
      alt={p.alt}
      decoding="async"
      loading={size === 'thumb' ? 'lazy' : 'eager'}
      draggable={false}
    />
  )
}

/** Paper confetti, drawn once per burst (CSS only). */
function Confetti({ burst, calm }: { burst: number; calm: boolean }) {
  const pieces = useMemo(() => {
    const colors = ['#ffb3e0', '#c9b8ff', '#ffd9a0', '#9ee6d0', '#ff8fc8', '#fff1b8']
    return Array.from({ length: calm ? 0 : 34 }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.7,
      dur: 2.6 + Math.random() * 1.8,
      rot: Math.random() * 360,
      drift: (Math.random() - 0.5) * 30,
      color: colors[i % colors.length],
      round: Math.random() < 0.3,
    }))
    // a new set of pieces for every burst (burst is the key)
  }, [burst, calm])
  if (!burst || calm) return null
  return (
    <div className="gang-confetti" key={burst} aria-hidden="true">
      {pieces.map((c, i) => (
        <i
          key={i}
          className={c.round ? 'is-round' : ''}
          style={{ left: `${c.left}%`, background: c.color, animationDelay: `${c.delay}s`, animationDuration: `${c.dur}s`, ['--rot' as string]: `${c.rot}deg`, ['--drift' as string]: `${c.drift}vw` }}
        />
      ))}
    </div>
  )
}

function Butterfly({ i }: { i: number }) {
  return (
    <svg className={`gang-fly gang-fly--${i}`} viewBox="0 0 40 30" aria-hidden="true">
      <g className="gang-fly__l"><path d="M20 15C14 4 4 2 3 8s6 9 17 7zM20 15C12 16 6 22 9 26s9-3 11-11z" /></g>
      <g className="gang-fly__r"><path d="M20 15C26 4 36 2 37 8s-6 9-17 7zM20 15C28 16 34 22 31 26s-9-3-11-11z" /></g>
      <path d="M19.4 8h1.2v15h-1.2z" fill="#4a2340" />
    </svg>
  )
}

/** The photo she tapped, big, with a bounce, stickers and a "HAHAHA!". */
function Lightbox({ index, onClose, onStep }: { index: number; onClose: () => void; onStep: (d: number) => void }) {
  const p = GANG_PHOTOS[index]
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => { close.current?.focus({ preventScroll: true }) }, [])
  return (
    <div className="gang-lb" role="dialog" aria-modal="true" aria-label={`Photo ${p.n} of ${GANG_PHOTOS.length}`} onClick={onClose}>
      <figure className="gang-lb__card" key={p.n} style={{ ['--tint' as string]: p.tint }} onClick={(e) => e.stopPropagation()}>
        <Pic p={p} size="1080" className="gang-lb__img" />
        {['😂', '🤣', '😜', '💖', '✨', '😭'].map((s, i) => (
          <span key={i} className={`gang-lb__sticker gang-lb__sticker--${i}`} aria-hidden="true">{s}</span>
        ))}
        <span className="gang-lb__haha" aria-hidden="true">{HAHA}</span>
        <figcaption className="gang-lb__caption">{p.caption}</figcaption>
      </figure>
      <div className="gang-lb__bar" onClick={(e) => e.stopPropagation()}>
        <button className="gang-round" onClick={() => onStep(-1)} aria-label="Previous photo">‹</button>
        <button className="gang-round gang-round--close" ref={close} onClick={onClose} aria-label="Close the photo">×</button>
        <button className="gang-round" onClick={() => onStep(1)} aria-label="Next photo">›</button>
      </div>
    </div>
  )
}

export default function Gang() {
  const calm = useSettings((s) => s.reducedMotion)
  const [step, setStep] = useState(0)
  const [lightbox, setLightbox] = useState<number | null>(null)
  const [closing, setClosing] = useState(false)
  const [stay, setStay] = useState(false)
  const [burst, setBurst] = useState(0)
  const [trackTitle, setTrackTitle] = useState<string | null>(null)
  const root = useRef<HTMLDivElement>(null)

  const featured = step >= PHOTO0 && step < COLLAGE ? step - PHOTO0 : -1
  const collage = step >= COLLAGE

  // ---- music: the same score, its Tamil love theme (or a licensed track if one was added) ----
  useEffect(() => {
    let alive = true
    score.setMood('gang')
    score.setLevel(1, 3)
    let retry: (() => void) | null = null
    void loadGangTrack().then((t) => {
      if (!t || !alive) return
      const play = async () => {
        const ok = await score.playTrack(t.src)
        if (!alive) { score.stopTrack(1); return }
        if (ok && t.title) setTrackTitle(t.title)
      }
      if (score.started) { void play(); return }
      // audio only exists after a tap: try again right after the first one
      retry = () => { retry && window.removeEventListener('pointerdown', retry); window.setTimeout(() => { if (alive) void play() }, 80) }
      window.addEventListener('pointerdown', retry, { once: true })
    })
    return () => {
      alive = false
      if (retry) window.removeEventListener('pointerdown', retry)
      score.stopTrack(1.5)
      score.setMood('dawn')
      score.setLevel(0.9, 3)
    }
  }, [])

  // ---- opening: fade in over the universe, then let the 3D canvas rest underneath ----
  useEffect(() => {
    const t = window.setTimeout(() => gang.set({ covered: true }), calm ? 500 : 1500)
    return () => { window.clearTimeout(t); gang.set({ covered: false }) }
  }, [calm])

  const leave = useCallback(() => {
    if (closing) return
    setClosing(true)
    setLightbox(null)
    gang.set({ covered: false }) // the universe starts drawing again before it is uncovered
    window.setTimeout(() => gang.set({ open: false }), calm ? 300 : 1200)
  }, [closing, calm])

  // ---- the one timer (paused while a photo is open; "stay" keeps the scrapbook at the end) ----
  useEffect(() => {
    if (lightbox !== null || closing) return
    if (step >= DONE && stay) return
    const t = window.setTimeout(() => (step >= DONE ? leave() : setStep((s) => s + 1)), DURATION[step])
    return () => window.clearTimeout(t)
  }, [step, lightbox, closing, stay, leave])

  // ---- what each step does once: little sounds, confetti; and the next photo loads early ----
  useEffect(() => {
    const later: number[] = []
    const at = (ms: number, f: () => void) => later.push(window.setTimeout(f, ms))
    if (step === 3) score.boing(0.8)
    if (step === 4) { score.sparkle(1.4); setBurst((b) => b + 1) }
    if (step >= PHOTO0 && step < COLLAGE) {
      const p = GANG_PHOTOS[step - PHOTO0]
      at(calm ? 0 : 380, () => score.pop())
      at(900, () => score.sparkle(0.5))
      if (p.accent) at(1600, () => (p.accent === 'boing' ? score.boing(0.7) : score.giggle(0.9)))
    }
    if (step === COLLAGE) { score.sparkle(1.2); setBurst((b) => b + 1) }
    if (step === COLLAGE + 1) score.boing(0.6)
    if (step === COLLAGE + 3) score.sparkle(1.6)
    if (step === LAST_LINE) { at(500, () => score.giggle(1)); setBurst((b) => b + 1) }
    const next = step + 1 - PHOTO0
    if (next >= 0 && next < GANG_PHOTOS.length) new Image().src = photoSrc(GANG_PHOTOS[next].n, '720')
    return () => later.forEach(window.clearTimeout)
  }, [step, calm])

  // ---- navigation ----
  const goPhoto = useCallback((i: number) => {
    setStay(false)
    setStep(PHOTO0 + Math.min(GANG_PHOTOS.length - 1, Math.max(0, i)))
  }, [])
  const another = useCallback(() => {
    if (featured >= 0) {
      if (featured < GANG_PHOTOS.length - 1) goPhoto(featured + 1)
      else setStep(COLLAGE)
      return
    }
    // in the collage: open the next memory big
    setLightbox((l) => (l === null ? Math.floor(Math.random() * GANG_PHOTOS.length) : (l + 1) % GANG_PHOTOS.length))
    score.boing(0.6)
  }, [featured, goPhoto])
  const openPhoto = useCallback((i: number) => {
    setLightbox(i)
    score.boing(0.7)
    window.setTimeout(() => score.giggle(0.8), 420)
  }, [])
  const stepLightbox = useCallback((d: number) => {
    setLightbox((l) => (l === null ? l : (l + d + GANG_PHOTOS.length) % GANG_PHOTOS.length))
    score.pop(0.7)
  }, [])
  const skip = useCallback(() => setStep(LAST_LINE), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { if (lightbox !== null) setLightbox(null); return }
      if (lightbox !== null) {
        if (e.key === 'ArrowRight') stepLightbox(1)
        if (e.key === 'ArrowLeft') stepLightbox(-1)
        return
      }
      if (featured >= 0 && e.key === 'ArrowRight') another()
      if (featured > 0 && e.key === 'ArrowLeft') goPhoto(featured - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightbox, featured, another, goPhoto, stepLightbox])

  useEffect(() => { root.current?.focus({ preventScroll: true }) }, [])

  const placed = collage ? GANG_PHOTOS.length : Math.max(0, step - PHOTO0)
  const shownLines = collage ? Math.min(COLLAGE_LINES.length, step - COLLAGE + 1) : 0
  const photo = featured >= 0 ? GANG_PHOTOS[featured] : null

  return (
    <div
      ref={root}
      tabIndex={-1}
      className={`gang ${closing ? 'is-closing' : ''} ${calm ? 'gang--calm' : ''} ${collage ? 'is-collage' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Bonus chapter: Harsu and her crazy gang"
    >
      <div className="gang-paper" aria-hidden="true">
        {Array.from({ length: 14 }, (_, i) => <i key={i} className={`gang-glow gang-glow--${i % 7}`} style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%`, animationDelay: `${(i % 5) * 0.7}s` }} />)}
      </div>
      {!calm && (step <= 4 || collage) && [0, 1, 2].map((i) => <Butterfly key={i} i={i} />)}

      {/* intro: the secret evidence */}
      {step < PHOTO0 && (
        <div className="gang-intro" aria-live="polite">
          {step < 3 && <p className={`gang-shout gang-shout--${step}`} key={step}><Text>{INTRO_LINES[step]}</Text></p>}
          {step === 3 && <p className="gang-stamp" key="stamp"><Text>{EVIDENCE}</Text></p>}
          {step === 4 && (
            <h2 className="gang-title" key="title">
              {TITLE.split(' ').map((w, i) => <span key={i}><span className="gang-title__word" style={{ animationDelay: `${i * 0.14}s` }}>{w}</span>{' '}</span>)}
              <span className="gang-title__heart" aria-hidden="true">❤️</span>
            </h2>
          )}
          {step <= 4 && (
            <div className="gang-frames" aria-hidden="true">
              <span className="gang-frame gang-frame--a" />
              <span className="gang-frame gang-frame--b" />
              <span className="gang-frame gang-frame--c" />
            </div>
          )}
        </div>
      )}

      {/* the scrapbook board / the collage */}
      <div className="gang-board">
        {GANG_PHOTOS.map((p, i) => {
          if (i >= placed) return null
          const s = SLOTS[i]
          return (
            <button
              key={p.n}
              className={`gang-thumb gang-thumb--${p.n} ${p.w > p.h ? 'is-wide' : ''}`}
              style={{
                ['--tint' as string]: p.tint,
                ['--x' as string]: `${s.x}%`, ['--y' as string]: `${s.y}%`, ['--r' as string]: `${s.r}deg`, ['--w' as string]: `${s.w}vmin`,
                ['--px' as string]: `${s.px}%`, ['--py' as string]: `${s.py}%`, ['--pr' as string]: `${s.pr}deg`, ['--pw' as string]: `${s.pw}vmin`,
                ['--lx' as string]: `${s.lx}%`, ['--ly' as string]: `${s.ly}%`, ['--lr' as string]: `${s.lr}deg`, ['--lw' as string]: `${s.lw}vw`,
                ['--i' as string]: i,
              }}
              onClick={() => openPhoto(i)}
              aria-label={`Open photo ${p.n}: ${p.caption}`}
              tabIndex={collage || featured < 0 ? 0 : -1}
            >
              <Pic p={p} size="thumb" />
            </button>
          )
        })}
      </div>

      {/* the photo on stage */}
      {photo && (
        <div className="gang-stage" aria-live="polite">
          <figure className={`gang-card gang-card--${photo.entrance} ${photo.w > photo.h ? 'is-wide' : ''}`} key={photo.n} style={{ ['--tint' as string]: photo.tint }}>
            <button className="gang-card__tap" onClick={() => openPhoto(featured)} aria-label={`Open photo ${photo.n} big`}>
              <Pic p={photo} size="720" className="gang-card__img" />
            </button>
            <span className="gang-tape gang-tape--l" aria-hidden="true" />
            <span className="gang-tape gang-tape--r" aria-hidden="true" />
            {photo.stickers.map(([e, x, y, r], k) => (
              <span key={k} className="gang-sticker" style={{ left: `${x}%`, top: `${y}%`, ['--r' as string]: `${r}deg`, animationDelay: `${0.75 + k * 0.18}s` }} aria-hidden="true">{e}</span>
            ))}
            <figcaption className="gang-bubble">{photo.caption}</figcaption>
          </figure>
          <div className="gang-controls">
          <div className="gang-nav">
            <button className="gang-round" onClick={() => goPhoto(featured - 1)} disabled={featured === 0} aria-label="Previous memory">‹</button>
            <span className="gang-count" aria-hidden="true">{featured + 1} / {GANG_PHOTOS.length}</span>
            <button className="gang-round" onClick={another} aria-label="Next memory">›</button>
          </div>
          <button className="gang-pill" onClick={another}>{ANOTHER} 😂</button>
          </div>
        </div>
      )}

      {/* the collage words */}
      {collage && (
        <div className="gang-words" aria-live="polite">
          <div className="gang-pairs">
            {[0, 2, 4].map((k) => (
              <div key={k} className={`gang-pair ${shownLines > k + 2 ? 'is-past' : ''}`}>
                {[k, k + 1].map((i) => (
                  <p key={i} className={`gang-line gang-line--${i} ${i < shownLines ? 'is-on' : ''}`}><Text>{COLLAGE_LINES[i]}</Text></p>
                ))}
              </div>
            ))}
          </div>
          <div className={`gang-end ${step >= DONE ? 'is-on' : ''}`} aria-hidden={step < DONE}>
            <button className="gang-pill gang-pill--home" onClick={leave} tabIndex={step >= DONE ? 0 : -1}>Back to the birthday universe ❤️</button>
            <div className="gang-end__more">
              <button className="text-btn" onClick={another} tabIndex={step >= DONE ? 0 : -1}>{ANOTHER}</button>
              {!stay ? (
                <button className="text-btn" onClick={() => setStay(true)} tabIndex={step >= DONE ? 0 : -1}>Stay with the gang</button>
              ) : (
                <button className="text-btn" onClick={() => { setStay(false); setStep(0) }} tabIndex={step >= DONE ? 0 : -1}>Watch it again</button>
              )}
            </div>
          </div>
        </div>
      )}

      <Confetti burst={burst} calm={calm} />
      {trackTitle && <p className="gang-track" aria-label={`Now playing: ${trackTitle}`}>♪ {trackTitle}</p>}
      {step < LAST_LINE && !closing && <button className="text-btn gang-skip" onClick={skip}>Skip ›</button>}
      {lightbox !== null && <Lightbox index={lightbox} onClose={() => setLightbox(null)} onStep={stepLightbox} />}
    </div>
  )
}
