/** Shared, mutable input state read inside the frame loop (never through React state). */
export interface TapEvent {
  x: number
  y: number
  ndcX: number
  ndcY: number
}
type TapListener = (e: TapEvent) => boolean | void

export const input = {
  /** Drag target, normalised to [-1, 1]. */
  dragX: 0,
  dragY: 0,
  dragging: false,
  /** Device-orientation target, normalised to [-1, 1]. */
  orientX: 0,
  orientY: 0,
  /** Smoothed combined look offset written by the camera rig. */
  lookX: 0,
  lookY: 0,
  /** Last pointer position in NDC and when it last moved (ms), for proximity effects. */
  pointerX: 0,
  pointerY: 0,
  pointerAt: -1e9,
}

const tapListeners: TapListener[] = []

/** Listeners are called most-recent-first; returning true consumes the tap. */
export function onTap(listener: TapListener): () => void {
  tapListeners.unshift(listener)
  return () => {
    const i = tapListeners.indexOf(listener)
    if (i >= 0) tapListeners.splice(i, 1)
  }
}

const clamp = (v: number, a = -1, b = 1) => Math.min(b, Math.max(a, v))

/** Attach pointer + keyboard listeners to the canvas host. Returns a cleanup. */
export function attachInput(el: HTMLElement): () => void {
  let startX = 0, startY = 0, lastX = 0, lastY = 0, startT = 0, moved = 0
  let activeId: number | null = null

  const down = (e: PointerEvent) => {
    if (activeId !== null) return
    activeId = e.pointerId
    track(e)
    startX = lastX = e.clientX
    startY = lastY = e.clientY
    startT = performance.now()
    moved = 0
    input.dragging = true
    el.setPointerCapture?.(e.pointerId)
  }
  const track = (e: PointerEvent) => {
    const rect = el.getBoundingClientRect()
    input.pointerX = ((e.clientX - rect.left) / rect.width) * 2 - 1
    input.pointerY = -((e.clientY - rect.top) / rect.height) * 2 + 1
    input.pointerAt = performance.now()
  }
  const move = (e: PointerEvent) => {
    track(e)
    if (e.pointerId !== activeId) return
    const dx = e.clientX - lastX
    const dy = e.clientY - lastY
    lastX = e.clientX
    lastY = e.clientY
    moved += Math.abs(dx) + Math.abs(dy)
    const size = Math.min(window.innerWidth, window.innerHeight)
    input.dragX = clamp(input.dragX + (dx / size) * 2.2)
    input.dragY = clamp(input.dragY + (dy / size) * 2.2)
  }
  const up = (e: PointerEvent) => {
    if (e.pointerId !== activeId) return
    activeId = null
    input.dragging = false
    const dt = performance.now() - startT
    const travel = Math.hypot(e.clientX - startX, e.clientY - startY)
    if (travel < 12 && moved < 24 && dt < 600) {
      const rect = el.getBoundingClientRect()
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top
      const tap: TapEvent = { x, y, ndcX: (x / rect.width) * 2 - 1, ndcY: -(y / rect.height) * 2 + 1 }
      for (const l of [...tapListeners]) if (l(tap) === true) break
    }
  }
  const key = (e: KeyboardEvent) => {
    const step = 0.12
    if (e.key === 'ArrowLeft') input.dragX = clamp(input.dragX - step)
    else if (e.key === 'ArrowRight') input.dragX = clamp(input.dragX + step)
    else if (e.key === 'ArrowUp') input.dragY = clamp(input.dragY - step)
    else if (e.key === 'ArrowDown') input.dragY = clamp(input.dragY + step)
  }

  el.addEventListener('pointerdown', down)
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', up)
  el.addEventListener('pointercancel', up)
  window.addEventListener('keydown', key)
  return () => {
    el.removeEventListener('pointerdown', down)
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', up)
    el.removeEventListener('pointercancel', up)
    window.removeEventListener('keydown', key)
  }
}

/** Drag gently relaxes back toward centre when the user lets go. */
export function relaxDrag(dt: number) {
  if (input.dragging) return
  const k = Math.exp(-dt * 0.6)
  input.dragX *= k
  input.dragY *= k
}

// ---------- Device orientation (optional, permission-gated) ----------
type OrientationCtor = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> }
let baseBeta: number | null = null
let baseGamma: number | null = null
let orientationHandler: ((e: DeviceOrientationEvent) => void) | null = null

export function orientationSupported() {
  return typeof window !== 'undefined' && 'DeviceOrientationEvent' in window
}

/** Must be called from a user gesture (iOS requires it for the permission prompt). */
export async function enableOrientation(): Promise<'on' | 'denied' | 'unsupported'> {
  if (!orientationSupported()) return 'unsupported'
  const Ctor = DeviceOrientationEvent as OrientationCtor
  try {
    if (typeof Ctor.requestPermission === 'function') {
      const res = await Ctor.requestPermission()
      if (res !== 'granted') return 'denied'
    }
  } catch {
    return 'denied'
  }
  baseBeta = baseGamma = null
  orientationHandler = (e) => {
    if (e.beta == null || e.gamma == null) return
    if (baseBeta === null || baseGamma === null) { baseBeta = e.beta; baseGamma = e.gamma }
    input.orientX = clamp((e.gamma - baseGamma) / 25)
    input.orientY = clamp((e.beta - baseBeta) / 25)
  }
  window.addEventListener('deviceorientation', orientationHandler)
  return 'on'
}

export function disableOrientation() {
  if (orientationHandler) window.removeEventListener('deviceorientation', orientationHandler)
  orientationHandler = null
  input.orientX = input.orientY = 0
}
