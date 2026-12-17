import { useLove } from '../loveStore'
import { openViewer } from '../actions'
import { MEMORIES } from '../memories'
import { AmbientBackdrop } from './AmbientBackdrop'

/**
 * The journey without WebGL: each memory appears in its own painted environment (2D canvas),
 * crossfading from one to the next. Same story, same controls.
 */
export function FlatStage({ calm, lite }: { calm: boolean; lite: boolean }) {
  const stage = useLove((s) => s.stage)
  const station = useLove((s) => s.station)
  const moving = useLove((s) => s.moving)
  const m = stage === 'journey' && station >= 0 ? MEMORIES[station] : null
  return (
    <div className="flat-stage">
      <div className="love-flat-sky" aria-hidden="true" />
      {m && <AmbientBackdrop key={m.theme} theme={m.theme} calm={calm} lite={lite} />}
      {MEMORIES.map((mem, i) => (
        <button
          key={mem.id}
          className={`flat-photo ${m && i === station && !moving ? 'is-on' : ''}`}
          onClick={openViewer}
          tabIndex={m && i === station ? 0 : -1}
          aria-label={`View ${mem.title} full screen`}
        >
          {/* only the current and next images are requested */}
          {(i === station || i === station + 1) && <img src={mem.frame} alt="" width={768} height={Math.round((768 * mem.height) / mem.width)} decoding="async" />}
        </button>
      ))}
    </div>
  )
}
