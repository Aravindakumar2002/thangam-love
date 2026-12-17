/**
 * Birthday date logic. Harsu's birthday is 18 December, reckoned in India Standard Time
 * (Asia/Kolkata) wherever the page is opened. Nothing here counts down or expires: the
 * experience plays the same on the morning of the birthday, later that day, or any day after.
 */
export const BIRTHDAY = { month: 12, day: 18 } as const
export const BIRTHDAY_TZ = 'Asia/Kolkata'

/** Today's calendar date in Asia/Kolkata (falls back to the device's date if Intl lacks the zone). */
export function todayInKolkata(now = new Date()): { year: number; month: number; day: number } {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: BIRTHDAY_TZ, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(now)
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value)
    const year = get('year'), month = get('month'), day = get('day')
    if (year && month && day) return { year, month, day }
  } catch { /* old browser: use the device clock */ }
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() }
}

export type BirthdayMoment = 'today' | 'soon' | 'after'

/**
 * Where today sits relative to the birthday this experience celebrates:
 *  - 'today'  — it is 18 December in Kolkata;
 *  - 'soon'   — earlier in December (opened a little early: no countdown is shown);
 *  - 'after'  — any later day (the birthday being remembered is the most recent one).
 */
export function birthdayMoment(now = new Date()): { moment: BirthdayMoment; year: number } {
  const t = todayInKolkata(now)
  if (t.month === BIRTHDAY.month && t.day === BIRTHDAY.day) return { moment: 'today', year: t.year }
  if (t.month === BIRTHDAY.month && t.day < BIRTHDAY.day) return { moment: 'soon', year: t.year }
  // after the 18th of December, or January–November of a later year
  return { moment: 'after', year: t.month === BIRTHDAY.month ? t.year : t.year - 1 }
}

/** A gentle date line for the keepsake. Never a countdown, never "expired". */
export function birthdayLine(now = new Date()): string {
  const { moment, year } = birthdayMoment(now)
  if (moment === 'today') return 'Today is your day · 18 December ❤️'
  if (moment === 'soon') return `For your birthday · 18 December ${year}`
  return `Made for your birthday · 18 December ${year}`
}
