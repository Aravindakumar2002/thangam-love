import { useEffect, useState } from 'react'
import { useCover, usePhase, useTransitioning, type TransitionCover } from '../../state/sceneMachine'
import { sceneActions, useUI } from '../../state/uiStore'
import { useSettings } from '../../state/settingsStore'
import { SceneControls } from './SceneControls'
import { ButterflyReveal } from './ButterflyReveal'

/** HTML layer above the canvas: prompts, calls to action, light pulses and transition covers. */
export function ExperienceOverlay({ visible }: { visible: boolean }) {
  return (
    <div className={`overlay ${visible ? 'overlay--visible' : ''}`}>
      <Cover />
      <Pulse />
      <Prompts />
      <EncounterText />
      <CallToAction />
      {visible && <SceneControls />}
    </div>
  )
}

function Cover() {
  const cover = useCover()
  const [last, setLast] = useState<TransitionCover>('fade')
  useEffect(() => { if (cover !== 'none') setLast(cover) }, [cover])
  const type = cover !== 'none' ? cover : last
  return <div className={`cover cover--${type} ${cover !== 'none' ? 'cover--on' : ''}`} aria-hidden="true" />
}

function Pulse() {
  const pulse = useUI((s) => s.pulse)
  if (!pulse) return null
  return (
    <div key={pulse.id} className="pulse" style={{ left: pulse.x, top: pulse.y }} aria-hidden="true">
      <span />
      <span />
      <span />
    </div>
  )
}

function Prompts() {
  const prompt = useUI((s) => s.prompt)
  const orientation = useSettings((s) => s.orientation)
  const phase = usePhase()
  return (
    <div className="prompts" aria-live="polite">
      {prompt === 'touchLight' && (
        <button className="prompt prompt--light" onClick={() => sceneActions.touchLight?.()}>
          Touch the light
        </button>
      )}
      {prompt === 'touchButterfly' && <p className="prompt prompt--hint">Touch a butterfly</p>}
      {prompt === 'explore' && (
        <p className="prompt prompt--hint">{orientation === 'on' ? 'Tilt or drag to explore' : 'Drag to explore'}</p>
      )}
      {prompt === 'welcome' && phase === 'finalReveal' && (
        <p className="prompt prompt--welcome">
          {'Welcome to your Dream Dimension.'.split(' ').map((w, i) => (
            <span key={i} style={{ animationDelay: `${i * 0.22}s` }}>{w}&nbsp;</span>
          ))}
        </p>
      )}
    </div>
  )
}

function CallToAction() {
  const cta = useUI((s) => s.cta)
  const busy = useTransitioning()
  if (!cta) return null
  const label = cta === 'follow' ? 'Follow the butterflies' : cta === 'continue' || cta === 'finish' ? 'Continue' : 'Enter your world'
  const action = cta === 'follow' ? sceneActions.follow : cta === 'continue' ? sceneActions.continue : cta === 'finish' ? sceneActions.finish : sceneActions.enter
  return (
    <div className={`cta cta--${cta}`}>
      <button className={cta === 'enter' ? 'primary-btn' : 'ghost-btn'} onClick={() => action?.()} disabled={busy} autoFocus={cta === 'enter' || cta === 'finish'}>
        {label}
      </button>
    </div>
  )
}

/** Text of the butterfly encounter; its stage is advanced by the encounter timeline. */
function EncounterText() {
  const stage = useUI((s) => s.encounterStage)
  const phase = usePhase()
  if (phase !== 'encounter') return null
  return <ButterflyReveal stage={stage} />
}
