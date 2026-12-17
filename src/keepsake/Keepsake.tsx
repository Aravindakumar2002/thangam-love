import { useEffect, useMemo, useRef, useState } from 'react'
import '@fontsource/cormorant-garamond/latin-600.css'
import '@fontsource/dancing-script/latin-400.css'
import '@fontsource/dancing-script/latin-600.css'
import { LETTER_BODY, LETTER_CLOSING, LETTER_TITLE } from '../phase3/letter'
import { BIRTHDAY_LINE, MESSAGE, heartMemories } from '../phase4/content'
import { birthdayLine } from '../phase4/birthday'
import './keepsake.css'

/** The address of the whole experience (where it is deployed), and of this keepsake page. */
export const experienceUrl = () => new URL(import.meta.env.BASE_URL, location.origin).href
export const keepsakeUrl = () => `${experienceUrl()}?keepsake`

type ShareResult = 'shared' | 'copied' | 'manual' | null

/** Native share sheet where there is one, otherwise copy the link; if both fail, show it to copy by hand. */
async function shareLink(url: string, text: string): Promise<ShareResult> {
  const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> }
  if (nav.share) {
    try { await nav.share({ title: 'HARSU — Dream Dimension', text, url }); return 'shared' } catch (e) {
      if ((e as Error)?.name === 'AbortError') return null
    }
  }
  try { await navigator.clipboard.writeText(url); return 'copied' } catch { return 'manual' }
}

export interface KeepsakeProps {
  /** 'overlay': opened over the final scene · 'page': opened directly at ?keepsake. */
  mode: 'overlay' | 'page'
  onClose?: () => void
  /** Start the whole experience again (in the overlay; the page reloads the experience instead). */
  onReplay?: () => void
}

/**
 * KEEP THIS LITTLE UNIVERSE — a calm, scrollable page with her birthday message, the love letter
 * from Phase 3 and the photographs, a replay button and a way to share the experience's link.
 * It lives at its own address (?keepsake), so it can be opened again from the same link. Nothing
 * is stored or uploaded, and no download is offered.
 */
export function Keepsake({ mode, onClose, onReplay }: KeepsakeProps) {
  const memories = useMemo(() => heartMemories(7), [])
  const [status, setStatus] = useState<{ which: 'experience' | 'keepsake'; result: ShareResult } | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const dateLine = useMemo(() => birthdayLine(), [])

  useEffect(() => { root.current?.focus() }, [])
  useEffect(() => {
    if (mode !== 'overlay' || !onClose) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mode, onClose])
  useEffect(() => {
    if (mode === 'page') document.title = 'Keep this little universe · HARSU ❤️'
  }, [mode])

  const share = async (which: 'experience' | 'keepsake') => {
    const url = which === 'experience' ? experienceUrl() : keepsakeUrl()
    const result = await shareLink(url, which === 'experience' ? 'A little universe made for Harsu ❤️' : 'Our little universe, kept ❤️')
    setStatus(result ? { which, result } : null)
  }
  const replay = () => {
    if (mode === 'overlay' && onReplay) onReplay()
    else location.href = experienceUrl()
  }

  return (
    <div ref={root} className={`keepsake keepsake--${mode}`} role={mode === 'overlay' ? 'dialog' : 'main'} aria-modal={mode === 'overlay' ? true : undefined} aria-label="Keep this little universe" tabIndex={-1}>
      <div className="keepsake__stars" aria-hidden="true" />
      {mode === 'overlay' && onClose && (
        <button className="text-btn keepsake__close" onClick={onClose}>‹ Back to our universe</button>
      )}
      <article className="keepsake__page">
        <header className="keepsake__head">
          <p className="keepsake__kicker">Keep this little universe</p>
          <h1 className="keepsake__name">HARSU <span aria-label="love" role="img">❤️</span></h1>
          <p className="keepsake__date">{dateLine}</p>
        </header>

        <section className="keepsake__section" aria-labelledby="ks-message">
          <h2 id="ks-message" className="keepsake__h">A message only for you</h2>
          <div className="keepsake__message">
            {MESSAGE.map((l, i) => <p key={i}>{l}</p>)}
            <p className="keepsake__birthday">{BIRTHDAY_LINE}</p>
          </div>
        </section>

        <section className="keepsake__section" aria-labelledby="ks-memories">
          <h2 id="ks-memories" className="keepsake__h">Our memories</h2>
          <ul className="keepsake__photos">
            {memories.map((m) => (
              <li key={m.id} className="keepsake__photo">
                <picture>
                  <source type="image/avif" srcSet={m.avif} />
                  <img src={m.webp} alt={m.title} width={m.width} height={m.height} loading="lazy" decoding="async" />
                </picture>
                <p className="keepsake__caption">
                  <span>{m.caption}</span>
                  {m.kind === 'artwork' && <em className="keepsake__tag">imagined scene</em>}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section className="keepsake__section keepsake__letter" aria-labelledby="ks-letter">
          <h2 id="ks-letter" className="keepsake__h">Your letter</h2>
          <div className="keepsake__paper">
            <p className="keepsake__letter-title">{LETTER_TITLE}</p>
            {LETTER_BODY.map((p, i) => <p key={i} className="keepsake__para">{p}</p>)}
            {LETTER_CLOSING.map((p, i) => <p key={i} className="keepsake__closing">{p}</p>)}
          </div>
        </section>

        <footer className="keepsake__foot">
          <div className="keepsake__actions">
            <button className="ghost-btn keepsake__replay" onClick={replay}>Relive our universe</button>
            <button className="ghost-btn ghost-btn--quiet" onClick={() => void share('experience')}>Share this little universe</button>
            <button className="text-btn" onClick={() => void share('keepsake')}>Copy the link to this page</button>
          </div>
          <p className="keepsake__status" role="status" aria-live="polite">
            {status?.result === 'copied' && 'Link copied. ❤️'}
            {status?.result === 'shared' && 'Shared. ❤️'}
          </p>
          {status?.result === 'manual' && (
            <input className="keepsake__url" readOnly value={status.which === 'experience' ? experienceUrl() : keepsakeUrl()} onFocus={(e) => e.currentTarget.select()} aria-label="Link to copy" />
          )}
          <p className="keepsake__note">This page has its own link: open it again whenever you want to come back.</p>
        </footer>
      </article>
    </div>
  )
}

/** The keepsake opened directly at ?keepsake: the page on its own (no 3D, no audio). */
export default function KeepsakePage() {
  return <Keepsake mode="page" />
}
