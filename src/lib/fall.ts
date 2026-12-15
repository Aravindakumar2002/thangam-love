/** Shared fall state: GSAP tweens `speed`, the frame loop integrates `travel`. */
export const fall = {
  speed: 0,
  travel: 0,
  /** How present the fall's own effects (streaks, fragments, rushing clouds) are, 0..1. */
  presence: 0,
}
export function resetFall() {
  fall.speed = 0
  fall.travel = 0
  fall.presence = 0
}
