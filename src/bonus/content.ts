/**
 * BONUS CHAPTER — "HARSU & HER CRAZY GANG". All words and the five friendship photos, in order.
 * The photos are prepared by scripts/process-gang.mjs (originals stay untouched in photos-source/gang).
 */
const BASE = import.meta.env.BASE_URL

export const INTRO_LINES = ['WAITTT... 😂', 'Before you leave...', 'I have something VERY IMPORTANT to show you!'] as const
export const EVIDENCE = 'SECRET EVIDENCE FOUND! 🤣'
export const TITLE = 'HARSU & HER CRAZY GANG'

export type Entrance = 'swing' | 'drop' | 'spin' | 'slide' | 'zoom'
export type Accent = 'boing' | 'giggle' | null

export interface GangPhoto {
  n: number
  caption: string
  /** Width / height of the prepared image (so the card never jumps while it loads). */
  w: number
  h: number
  entrance: Entrance
  /** Border colour of the scrapbook card. */
  tint: string
  /** Stickers on the card's frame, never over a face: [emoji, x %, y %, rotation]. */
  stickers: [string, number, number, number][]
  /** A gentle comedic sound for the funniest ones. */
  accent: Accent
  alt: string
}

export const GANG_PHOTOS: GangPhoto[] = [
  {
    n: 1, w: 590, h: 1194, entrance: 'swing', tint: '#ffb3e0', accent: null,
    caption: 'Video call memories... someone is always watching! 😂',
    stickers: [['👀', 95, 50, 12], ['📱', 5, 18, -14], ['✨', 93, -3, 0]],
    alt: 'Harsu on a video call, with a friend watching from the little window in the corner',
  },
  {
    n: 2, w: 822, h: 590, entrance: 'drop', tint: '#c9b8ff', accent: 'boing',
    caption: 'Camera ON... seriousness OFF! 🤣',
    stickers: [['🎬', 5, -4, -12], ['🤪', 95, -4, 14], ['💫', 95, 66, 0]],
    alt: 'A sideways video still of friends laughing in a college corridor',
  },
  {
    n: 3, w: 1048, h: 590, entrance: 'spin', tint: '#ffd9a0', accent: null,
    caption: 'Bestie mode: 100% activated! 😭',
    stickers: [['💖', 5, 66, -10], ['👯‍♀️', 95, -4, 10], ['⭐', 50, -5, 0]],
    alt: 'Two best friends side by side in a college corridor',
  },
  {
    n: 4, w: 590, h: 812, entrance: 'slide', tint: '#9ee6d0', accent: 'giggle',
    caption: 'When the filter becomes the main character! 😂',
    stickers: [['🐰', 95, 42, 14], ['🦆', 5, 58, -8], ['😂', 5, -4, -12]],
    alt: 'Two friends with a googly-eyes filter pulling funny faces, a friend on a video call in the corner',
  },
  {
    n: 5, w: 590, h: 1048, entrance: 'zoom', tint: '#ffc38f', accent: 'boing',
    caption: 'Proof that this gang is never normal! ❤️🤣',
    stickers: [['🤣', 95, -3, 12], ['❤️', 5, 66, -10], ['🎉', 5, -4, -6]],
    alt: 'Harsu smiling in the office with her friends around her',
  },
]

export const photoSrc = (n: number, size: '720' | '1080' | 'thumb', ext: 'webp' | 'avif' = 'webp') =>
  `${BASE}gang/${n}-${size}.${ext}`

export const COLLAGE_LINES = [
  'One thing is confirmed...',
  'HARSU + FRIENDS = UNLIMITED CHAOS! 🤣',
  'Never stop smiling, laughing and being your crazy self.',
  'Happy Birthday, Harsu! ❤️',
  'Love gives you butterflies...',
  'But friends give you HEADACHES! 😂❤️',
] as const

export const HAHA = 'HAHAHA!'
export const ANOTHER = 'Show me another memory!'
