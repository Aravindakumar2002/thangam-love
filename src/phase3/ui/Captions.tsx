import { useEffect, useState } from 'react'
import { useCeleb, type Caption } from '../celebStore'

/** The cinematic lines, cross-faded. The last line stays mounted while it fades away. */
export function Captions() {
  const caption = useCeleb((s) => s.caption)
  const [last, setLast] = useState<Caption | null>(caption)
  useEffect(() => { if (caption) setLast(caption) }, [caption])
  const shown = caption ?? last
  return (
    <div className="celeb-captions" aria-live="polite">
      {shown && (
        <p key={shown.id} className={`celeb-caption celeb-caption--${shown.kind} ${caption ? 'is-on' : 'is-off'}`}>
          {shown.text}
        </p>
      )}
    </div>
  )
}
