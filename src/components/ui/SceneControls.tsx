import { useEffect, useState } from 'react'
import { MusicToggle, SoundControls } from './SoundControls'
import { SKIPPABLE, skipIntro, usePhase, useTransitioning } from '../../state/sceneMachine'
import { settings, useSettings } from '../../state/settingsStore'
import { disableOrientation, enableOrientation, orientationSupported } from '../../lib/input'
import { audio } from '../../lib/audio'

/** Persistent controls: sound, gentle motion, optional device tilt, and skip. */
export function SceneControls() {
  const phase = usePhase()
  const busy = useTransitioning()
  const reduced = useSettings((s) => s.reducedMotion)
  const orientation = useSettings((s) => s.orientation)
  const [coarse, setCoarse] = useState(false)
  useEffect(() => setCoarse(matchMedia('(pointer: coarse)').matches), [])

  const toggleOrientation = async () => {
    if (orientation === 'on') { disableOrientation(); settings.set({ orientation: 'off' }); return }
    const res = await enableOrientation()
    settings.set({ orientation: res })
  }

  const skip = () => {
    // Clicking is a user gesture, so ambience may start here if the user wants sound.
    const s = settings.get()
    if (s.soundOn && !audio.started) { audio.start(false); settings.set({ audioStarted: true }) }
    if (skipIntro()) audio.whoosh(1.2)
  }

  const canSkip = SKIPPABLE.includes(phase)
  return (
    <>
      <div className="controls controls--top" role="toolbar" aria-label="Experience controls">
        <SoundControls />
        <MusicToggle />
        <QualityControl />
        <button
          className="icon-btn"
          onClick={() => settings.set({ reducedMotion: !reduced })}
          aria-pressed={reduced}
          aria-label={reduced ? 'Gentle motion on. Switch to full motion' : 'Switch to gentle motion'}
          title={reduced ? 'Gentle motion: on' : 'Gentle motion'}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M3 12c3-5 6-5 9 0s6 5 9 0" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity={reduced ? 1 : 0.55} />
            {reduced && <circle cx="12" cy="12" r="1.6" fill="currentColor" />}
          </svg>
        </button>
        {coarse && orientationSupported() && orientation !== 'unsupported' && (
          <button
            className="icon-btn"
            onClick={toggleOrientation}
            aria-pressed={orientation === 'on'}
            aria-label={orientation === 'on' ? 'Turn off tilt to look around' : 'Tilt your device to look around'}
            title={orientation === 'denied' ? 'Motion access was denied' : 'Tilt to look'}
            disabled={orientation === 'denied'}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <rect x="7.5" y="3.5" width="9" height="17" rx="2" stroke="currentColor" strokeWidth="1.6" fill="none" transform="rotate(-14 12 12)" />
              <path d="M3 8a10 10 0 0 0 0 8M21 8a10 10 0 0 1 0 8" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" opacity={orientation === 'on' ? 1 : 0.5} />
            </svg>
          </button>
        )}
      </div>
      {canSkip && (
        <div className="controls controls--bottom">
          <button className="text-btn" onClick={skip} disabled={busy} aria-label={phase === 'encounter' ? 'Skip to the end of the entrance' : 'Skip the intro and go to the arrival'}>
            {phase === 'encounter' ? 'Skip' : 'Skip intro'} <span aria-hidden="true">›</span>
          </button>
        </div>
      )}
    </>
  )
}

const QUALITY_ORDER = ['auto', 'low', 'medium', 'high'] as const
const QUALITY_LABEL = { auto: 'Auto', low: 'Low', medium: 'Med', high: 'High' } as const

/** Cycle rendering quality. Changing it rebuilds the 3D scene at the new level. */
function QualityControl() {
  const pref = useSettings((s) => s.qualityPref)
  const tier = useSettings((s) => s.tier)
  const next = QUALITY_ORDER[(QUALITY_ORDER.indexOf(pref) + 1) % QUALITY_ORDER.length]
  return (
    <button
      className="icon-btn quality-btn"
      onClick={() => settings.set({ qualityPref: next })}
      aria-label={`Quality: ${QUALITY_LABEL[pref]}${pref === 'auto' ? ` (${tier})` : ''}. Switch to ${QUALITY_LABEL[next]}`}
      title={`Quality: ${pref === 'auto' ? `Auto (${tier})` : QUALITY_LABEL[pref]}`}
    >
      {QUALITY_LABEL[pref]}
    </button>
  )
}
