/**
 * The emotional text of the butterfly encounter (HTML over the canvas, so it stays crisp and
 * readable at any size). `stage` 1..4 reveals the lines in order; words and letters ease in.
 * Also used by the no-WebGL fallback.
 */
const LINE_1 = 'Somewhere between a dream and a beautiful reality...'
const LINE_2 = 'A whole universe was waiting to welcome you.'
const CODA = 'You make this little universe more beautiful.'

function Words({ text, step = 0.11 }: { text: string; step?: number }) {
  return (
    <>
      {text.split(' ').map((w, i) => (
        <span key={i}>
          <span className="reveal__word" style={{ transitionDelay: `${i * step}s` }}>{w}</span>{' '}
        </span>
      ))}
    </>
  )
}

export function ButterflyReveal({ stage }: { stage: number }) {
  return (
    <div className="reveal" aria-live="polite">
      <div className="reveal__top">
        <p className={`reveal__line ${stage >= 1 ? 'is-on' : ''} ${stage >= 3 ? 'is-dim' : ''}`} aria-hidden={stage < 1}>
          <Words text={LINE_1} />
        </p>
        <p className={`reveal__line reveal__line--second ${stage >= 2 ? 'is-on' : ''} ${stage >= 3 ? 'is-dim' : ''}`} aria-hidden={stage < 2}>
          <Words text={LINE_2} />
        </p>
      </div>
      <div className="reveal__bottom">
        <h2 className={`reveal__name ${stage >= 3 ? 'is-on' : ''}`} aria-label="HARSU ❤️" aria-hidden={stage < 3}>
          {'HARSU'.split('').map((ch, i) => (
            <span key={i} className="reveal__letter" style={{ transitionDelay: `${0.15 + i * 0.16}s` }} aria-hidden="true">{ch}</span>
          ))}
          <span className="reveal__heart" aria-hidden="true">
            <svg viewBox="0 0 32 29" width="1em" height="1em">
              <defs>
                <linearGradient id="heartFill" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#ffc2e6" />
                  <stop offset="0.55" stopColor="#ff6fb8" />
                  <stop offset="1" stopColor="#e2a35c" />
                </linearGradient>
              </defs>
              <path d="M16 28.5C7.2 21.6 1.5 16.4 1.5 9.6 1.5 5 5 1.5 9.4 1.5c2.7 0 5.1 1.4 6.6 3.6 1.5-2.2 3.9-3.6 6.6-3.6 4.4 0 7.9 3.5 7.9 8.1 0 6.8-5.7 12-14.5 18.9z" fill="url(#heartFill)" />
            </svg>
          </span>
        </h2>
        <p className={`reveal__coda ${stage >= 4 ? 'is-on' : ''}`} aria-hidden={stage < 4}>
          <Words text={CODA} step={0.07} />
        </p>
      </div>
    </div>
  )
}
