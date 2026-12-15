import { machine, PHASES, resetMachine, type Phase } from '../state/sceneMachine'
import { ui } from '../state/uiStore'
import { settings } from '../state/settingsStore'

/**
 * Reset shared experience state. Call it before (re)mounting the entrance, never during a
 * render, so no subscribed component is updated mid-render.
 */
export function resetExperience() {
  resetMachine()
  ui.set({ prompt: null, cta: null, pulse: null, encounterStage: 0 })
  if (import.meta.env.DEV) {
    // Dev-only shortcut for iterating on a scene: ?scene=butterflies
    const s = new URLSearchParams(location.search).get('scene') as Phase | null
    if (s && (PHASES as readonly string[]).includes(s) && s !== 'complete') machine.set({ phase: s, previous: 'awakening' })
    ;(window as unknown as { __dream: unknown }).__dream = { machine, settings, ui }
    // Test hooks (camera, atmosphere, fall, GSAP), loaded only on the dev server so the
    // production entry chunk stays free of three.js.
    void Promise.all([import('../lib/cinematics'), import('../lib/fall'), import('gsap')]).then(([c, f, g]) => {
      Object.assign((window as unknown as { __dream: object }).__dream, { rig: c.rig, atmosphere: c.atmosphere, fall: f.fall, gsap: g.default })
    })
  }
}
