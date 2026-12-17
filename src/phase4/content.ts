import { MEMORIES, type Memory } from '../phase2/memories'

/**
 * Every word Phase 4 shows, in one place. The message is shown exactly as written.
 */

export const SILENCE_LINES = ['Before this journey ends…', "There's something I want you to know."]

export const HEART_LINES = ['Out of all the beautiful things in this universe…', 'You are my favourite.']

/** A message only for her: one entry per line, revealed one after another. */
export const MESSAGE: string[] = [
  'If I could live a thousand beautiful moments, I would still choose the ones with you.',
  "You don't have to be perfect to be precious to me.",
  'Your smile, your little moments, your presence... they make ordinary days feel special.',
  "And if tomorrow gives me another chance to make you smile, I'll be grateful for that too.",
  'You are my favourite part of this beautiful story. ❤️',
]

export const WISH_HINT = 'Tap a star to make a wish'
export const WISH_LINES = ["My wish isn't for a perfect life.", "It's for many more beautiful chapters together."]

export const REVEAL_LINES = ['This universe is beautiful...', 'But it became more beautiful when you became part of mine.']
export const THANK_YOU = 'Thank you for being YOU.'
export const BIRTHDAY_LINE = 'Happy Birthday, My Love. ❤️'

/**
 * The memories that float inside the glass heart and fill the keepsake: the couple's own
 * photographs, then any imagined scenes added to Phase 2 (`kind: 'artwork'`, reviewed for likeness
 * before they are added). Nothing here is regenerated or retouched: the same files Phase 2 shows.
 */
export function heartMemories(max = 7): Memory[] {
  const photos = MEMORIES.filter((m) => m.kind === 'photo')
  const imagined = MEMORIES.filter((m) => m.kind === 'artwork').slice(0, Math.max(0, max - photos.length))
  return [...photos, ...imagined].slice(0, max)
}
