import type { ZoneKind } from './journey'

/**
 * The memories shown on the Phase 2 journey, in order. The journey path, its environments and the
 * finale heart are all built from this list, so adding an entry is all it takes to add a stop.
 *
 * kind 'photo'   — one of the couple's own photographs (conservatively enhanced by
 *                  scripts/process-photos.mjs; untouched originals in public/memories/original/).
 * kind 'artwork' — an imagined, AI-generated scene (see docs/IMAGE_GENERATION.md). These are shown
 *                  with a small "imagined scene" label and are never presented as real moments.
 * kind 'cartoon' — an original cartoon of Mishti the cat and Pori the mouse (drawn by
 *                  scripts/render-cartoons.mjs), shown with a small "cartoon" label.
 *
 * Captions are intentionally generic: a feeling, never a date, place or event.
 */
export type MemoryTheme = 'moonGarden' | 'goldenSunset' | 'rainyLights'

export interface Memory {
  id: string
  kind: 'photo' | 'artwork' | 'cartoon'
  /** Small texture used on the floating 3D frame (768px wide WebP). */
  frame: string
  /** Full-screen sources (AVIF first, WebP fallback). */
  avif: string
  webp: string
  webpLarge: string
  /** The image as provided (photos: only rotated upright and cropped of black bars). */
  original: string
  width: number
  height: number
  title: string
  caption: string
  /** The 3D environment this memory floats in. */
  zone: ZoneKind
  /** 2D backdrop used when WebGL is unavailable. */
  theme: MemoryTheme
}

const base = import.meta.env.BASE_URL

const photo = (id: string, title: string, caption: string, zone: ZoneKind, theme: MemoryTheme): Memory => ({
  id,
  kind: 'photo',
  frame: `${base}memories/frame/${id}.webp`,
  avif: `${base}memories/enhanced/${id}-1280.avif`,
  webp: `${base}memories/enhanced/${id}-1280.webp`,
  webpLarge: `${base}memories/enhanced/${id}-2048.webp`,
  original: `${base}memories/original/${id}.jpg`,
  width: 2096,
  height: 1180,
  title,
  caption,
  zone,
  theme,
})

/**
 * An imagined scene produced with scripts/process-photos.mjs from public/memories/generated-source/.
 * Example (uncomment once the file exists and has been reviewed for likeness):
 *   artwork('g01', 1600, 900, 'Golden hour', 'Every sunset is warmer with you.', 'sunset', 'goldenSunset'),
 */
export const artwork = (id: string, width: number, height: number, title: string, caption: string, zone: ZoneKind, theme: MemoryTheme): Memory => ({
  id,
  kind: 'artwork',
  frame: `${base}memories/generated/frame/${id}.webp`,
  avif: `${base}memories/generated/${id}-1280.avif`,
  webp: `${base}memories/generated/${id}-1280.webp`,
  webpLarge: `${base}memories/generated/${id}-2048.webp`,
  original: `${base}memories/generated/${id}-2048.webp`,
  width,
  height,
  title,
  caption,
  zone,
  theme,
})

/** One of the original cartoon scenes rendered by scripts/render-cartoons.mjs (1600x900). */
const cartoon = (id: string, title: string, caption: string, zone: ZoneKind, theme: MemoryTheme): Memory => ({
  id,
  kind: 'cartoon',
  frame: `${base}memories/cartoon/frame/${id}.webp`,
  avif: `${base}memories/cartoon/${id}-1280.avif`,
  webp: `${base}memories/cartoon/${id}-1280.webp`,
  webpLarge: `${base}memories/cartoon/${id}-2048.webp`,
  original: `${base}memories/cartoon/${id}-2048.webp`,
  width: 1600,
  height: 900,
  title,
  caption,
  zone,
  theme,
})

export const MEMORIES: Memory[] = [
  photo('1', 'Beneath the trees', 'Every smile with you feels like coming home.', 'moonGarden', 'moonGarden'),
  cartoon('c01', 'The great chase', "I've been chasing your heart since day one. Still running. Still smiling.", 'sunset', 'goldenSunset'),
  cartoon('c02', 'Cheese for two', 'Some people give roses. You give me the whole cheese. That is true love.', 'flowerGarden', 'goldenSunset'),
  photo('2', 'Under an open sky', 'With you, even ordinary days feel like magic.', 'sunset', 'goldenSunset'),
  cartoon('c03', 'Bonk!', 'Falling for you, one pillow bonk at a time.', 'moonGarden', 'moonGarden'),
  cartoon('c05', 'The ice-cream thief', 'Ask before you take a bite. (You never ask.)', 'flowerGarden', 'goldenSunset'),
  photo('3', 'Side by side', 'Every journey is beautiful with you beside me.', 'butterflyGarden', 'rainyLights'),
  cartoon('c04', 'Blanket burrito', 'You stole the blanket and my heart. Only one is coming back.', 'moonGarden', 'rainyLights'),
  cartoon('c06', 'Truce on the moon', 'Every chase ends the same way: one milkshake, two straws.', 'floatingIsland', 'moonGarden'),
]
