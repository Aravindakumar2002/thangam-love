import type { QualityTier } from '../../lib/quality'

/** Phase 2's own budget per device tier (Phase 1's profile is left untouched). */
export interface JourneyQuality {
  tier: QualityTier
  dpr: [number, number]
  motes: number
  butterflies: number
  burst: number
  heart: number
  stars: number
  sky: number
  bloom: boolean
  antialias: boolean
}

export function journeyQuality(tier: QualityTier): JourneyQuality {
  if (tier === 'low') return { tier, dpr: [0.7, 1.1], motes: 320, butterflies: 10, burst: 600, heart: 700, stars: 900, sky: 256, bloom: false, antialias: false }
  if (tier === 'medium') return { tier, dpr: [0.85, 1.4], motes: 650, butterflies: 16, burst: 1200, heart: 1300, stars: 1800, sky: 384, bloom: true, antialias: false }
  return { tier, dpr: [1, 1.8], motes: 1000, butterflies: 24, burst: 2000, heart: 2000, stars: 3200, sky: 512, bloom: true, antialias: true }
}

