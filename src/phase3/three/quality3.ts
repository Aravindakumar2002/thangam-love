import type { QualityTier } from '../../lib/quality'

/** Phase 3's budget per device tier. Effects scale in count, never disappear. */
export interface CelebQuality {
  tier: QualityTier
  dpr: [number, number]
  butterflies: number
  /** Particles rising into the sky heart (and forming the name). */
  sky: number
  /** Particles pouring out of the gift. */
  gift: number
  fireworkBursts: number
  fireworkParticles: number
  motes: number
  petals: number
  stars: number
  skyRes: number
  bloom: boolean
  antialias: boolean
  /** Layers used to give the 3D name its depth. */
  nameLayers: number
}

export function celebQuality(tier: QualityTier): CelebQuality {
  if (tier === 'low') return { tier, dpr: [0.7, 1.1], butterflies: 10, sky: 2400, gift: 1400, fireworkBursts: 6, fireworkParticles: 90, motes: 240, petals: 45, stars: 900, skyRes: 256, bloom: false, antialias: false, nameLayers: 4 }
  if (tier === 'medium') return { tier, dpr: [0.85, 1.4], butterflies: 16, sky: 4800, gift: 2600, fireworkBursts: 8, fireworkParticles: 130, motes: 420, petals: 75, stars: 1800, skyRes: 384, bloom: true, antialias: false, nameLayers: 7 }
  return { tier, dpr: [1, 1.8], butterflies: 24, sky: 8000, gift: 4000, fireworkBursts: 10, fireworkParticles: 170, motes: 650, petals: 110, stars: 3200, skyRes: 512, bloom: true, antialias: true, nameLayers: 9 }
}
