import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useCeleb } from '../celebStore'
import { finishLetter } from '../flow'
import { LETTER_BODY, LETTER_CLOSING, LETTER_TITLE } from '../letter'

type Item = { text: string; kind: 'title' | 'para' | 'closing' }
const ITEMS: Item[] = [
  { text: LETTER_TITLE, kind: 'title' },
  ...LETTER_BODY.map((text) => ({ text, kind: 'para' as const })),
  ...LETTER_CLOSING.map((text) => ({ text, kind: 'closing' as const })),
]

/** How long a paragraph takes before the next one starts: readable, never sluggish. */
const pace = (it: Item, calm: boolean) => {
  if (it.kind === 'title') return calm ? 900 : 1900
  if (it.kind === 'closing') return calm ? 600 : 1300
  return Math.min(6200, Math.max(1600, 650 + it.text.length * (calm ? 14 : 22)))
}

/**
 * The love letter on premium paper. It unfolds, then appears paragraph by paragraph (an ink-like
 * sweep). Everything already written stays readable and the letter scrolls; it follows the newest
 * line unless she scrolls back up. "Show the whole letter" skips the animation; "Continue" goes on.
 */
export function Letter({ calm }: { calm: boolean }) {
  const open = useCeleb((s) => s.letter)
  const [mounted, setMounted] = useState(false)
  const [shown, setShown] = useState(0)
  const scroller = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  const programmatic = useRef(false)

  useEffect(() => {
    if (open) { setMounted(true); setShown(0); follow.current = true; return }
    const id = window.setTimeout(() => setMounted(false), 1400)
    return () => window.clearTimeout(id)
  }, [open])

  // reveal one paragraph after another (starts once the paper has unfolded)
  useEffect(() => {
    if (!open || shown >= ITEMS.length) return
    const delay = shown === 0 ? (calm ? 500 : 1700) : pace(ITEMS[shown - 1], calm)
    const id = window.setTimeout(() => setShown((n) => n + 1), delay)
    return () => window.clearTimeout(id)
  }, [open, shown, calm])

  // keep the newest line in view, unless she has scrolled back to reread
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el || !follow.current || shown === 0) return
    programmatic.current = true
    el.scrollTo({ top: el.scrollHeight, behavior: calm ? 'auto' : 'smooth' })
    const id = window.setTimeout(() => { programmatic.current = false }, 700)
    return () => window.clearTimeout(id)
  }, [shown, calm])

  const onScroll = () => {
    const el = scroller.current
    if (!el || programmatic.current) return
    follow.current = el.scrollTop + el.clientHeight >= el.scrollHeight - 40
  }

  if (!mounted) return null
  const done = shown >= ITEMS.length
  return (
    <section className={`letter ${open ? 'is-open' : 'is-closing'} ${calm ? 'letter--calm' : ''}`} aria-label="A letter for you">
      <div className="letter__paper">
        <div className="letter__scroll" ref={scroller} onScroll={onScroll} tabIndex={0}>
          <div className="letter__body">
            {ITEMS.map((it, i) => {
              const cls = `letter__${it.kind} ${i < shown ? 'is-in' : ''}`
              if (it.kind === 'title') return <h2 key={i} className={cls}>{it.text}</h2>
              return <p key={i} className={cls} aria-hidden={i >= shown}>{it.text}</p>
            })}
          </div>
        </div>
        <div className="letter__actions">
          {!done ? (
            <button className="text-btn" onClick={() => { follow.current = false; setShown(ITEMS.length) }}>Show the whole letter</button>
          ) : (
            <button className="ghost-btn letter__continue" onClick={finishLetter} autoFocus>Continue ❤</button>
          )}
        </div>
      </div>
    </section>
  )
}
