import { audio } from '../../lib/audio'
import { settings, useSettings } from '../../state/settingsStore'

// Keep the audio engine's music bus in step with the persisted preference.
audio.setMusic(settings.get().musicOn)
settings.subscribe(() => audio.setMusic(settings.get().musicOn))

/** Mute toggle for all sound. Audio is created only on this (or another) user gesture. */
export function SoundControls() {
  const soundOn = useSettings((s) => s.soundOn)
  const toggle = () => {
    const next = !soundOn
    settings.set({ soundOn: next })
    if (next && !audio.started) {
      audio.start(false)
      settings.set({ audioStarted: true })
    } else {
      audio.setMuted(!next)
    }
  }
  return (
    <button className="icon-btn" onClick={toggle} aria-pressed={soundOn} aria-label={soundOn ? 'Mute sound' : 'Turn sound on'} title={soundOn ? 'Mute' : 'Sound on'}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor" />
        {soundOn ? (
          <>
            <path d="M15.5 8.8a4.5 4.5 0 0 1 0 6.4" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            <path d="M18 6.3a8 8 0 0 1 0 11.4" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.7" />
          </>
        ) : (
          <path d="M16 9.5l5 5m0-5l-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        )}
      </svg>
    </button>
  )
}

/** Background music on/off (effects keep playing unless muted). */
export function MusicToggle() {
  const musicOn = useSettings((s) => s.musicOn)
  const soundOn = useSettings((s) => s.soundOn)
  const toggle = () => {
    const next = !musicOn
    settings.set({ musicOn: next })
    if (next && !audio.started) {
      settings.set({ soundOn: true, audioStarted: true })
      audio.start(false, true)
    } else if (next && !soundOn) {
      settings.set({ soundOn: true })
      audio.setMuted(false)
    }
  }
  return (
    <button className="icon-btn" onClick={toggle} aria-pressed={musicOn} aria-label={musicOn ? 'Turn music off' : 'Turn music on'} title={musicOn ? 'Music: on' : 'Music: off'}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" opacity={musicOn ? 1 : 0.5}>
        <path d="M9 17.5V6.5l10-2v11" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinejoin="round" />
        <circle cx="7" cy="17.5" r="2.2" fill="currentColor" />
        <circle cx="17" cy="15.5" r="2.2" fill="currentColor" />
        {!musicOn && <path d="M4 4l16 16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />}
      </svg>
    </button>
  )
}
