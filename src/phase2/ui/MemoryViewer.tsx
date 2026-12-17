import { useEffect, useRef } from 'react'
import { useLove } from '../loveStore'
import { closeViewer, next } from '../actions'
import { MEMORIES } from '../memories'

/**
 * Full-screen view of the memory she has reached. Behind it the 3D world is frozen (not
 * rendered) under a dark veil, so this costs almost nothing. Only the current image is mounted;
 * it is decoded before it fades in.
 */
export function MemoryViewer() {
  const open = useLove((s) => s.viewer)
  const station = useLove((s) => s.station)
  const m = station >= 0 ? MEMORIES[station] : null
  const closeBtn = useRef<HTMLButtonElement>(null)
  const img = useRef<HTMLImageElement>(null)

  useEffect(() => { if (open) closeBtn.current?.focus({ preventScroll: true }) }, [open])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeViewer()
      else if (e.key === 'ArrowRight' || e.key === 'Enter') { closeViewer(); window.setTimeout(next, 450) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // decode off the critical path, then fade in
  useEffect(() => {
    const el = img.current
    if (!open || !el) return
    el.classList.remove('is-loaded')
    const show = () => el.classList.add('is-loaded')
    if (el.complete && el.naturalWidth) { el.decode().then(show, show) } else { el.onload = () => { el.decode().then(show, show) } }
  }, [open, station])

  return (
    <div className={`viewer ${open ? 'viewer--open' : ''}`} role="dialog" aria-modal="true" aria-hidden={!open} aria-label={m ? `Memory ${station + 1}: ${m.title}` : 'Memory'}>
      <div className="viewer__veil" aria-hidden="true" />
      {open && m && (
        <figure className="viewer__slide">
          <picture>
            <source type="image/avif" srcSet={m.avif} />
            <source type="image/webp" srcSet={`${m.webp} 1280w, ${m.webpLarge} 2048w`} sizes="(max-width: 900px) 100vw, 80vw" />
            <img ref={img} className="viewer__photo" src={m.webp} alt={m.kind === 'cartoon' ? `${m.title} — a cartoon of a cat and a mouse in love` : m.kind === 'artwork' ? `${m.title} — an imagined scene of the two of us` : `${m.title} — a photograph of the two of us`} width={m.width} height={m.height} decoding="async" draggable={false} />
          </picture>
          <figcaption className="viewer__caption">
            <span className="viewer__title">{m.title}{m.kind === 'artwork' && ' · imagined scene'}{m.kind === 'cartoon' && ' · cartoon'}</span>
            <span className="viewer__line">{m.caption}</span>
          </figcaption>
        </figure>
      )}
      <button ref={closeBtn} className="viewer__close icon-btn" onClick={closeViewer} aria-label="Close" tabIndex={open ? 0 : -1}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </button>
      <div className="viewer__footer">
        <button className="primary-btn" onClick={() => { closeViewer(); window.setTimeout(next, 450) }} tabIndex={open ? 0 : -1}>Continue</button>
      </div>
    </div>
  )
}
