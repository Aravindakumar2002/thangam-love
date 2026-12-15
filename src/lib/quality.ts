/** Device-performance logic: pick a tier once, then let adaptive DPR fine-tune. */
export type QualityTier = 'low' | 'medium' | 'high'

export interface QualityProfile {
  tier: QualityTier
  dprRange: [number, number]
  stars: number
  dust: number
  sparks: number
  swarm: number
  streaks: number
  fragments: number
  clouds: number
  bloom: boolean
  nebulaOctaves: number
  antialias: boolean
}

const PROFILES: Record<QualityTier, QualityProfile> = {
  low: { tier: 'low', dprRange: [0.75, 1.25], stars: 1600, dust: 260, sparks: 320, swarm: 10, streaks: 260, fragments: 22, clouds: 18, bloom: false, nebulaOctaves: 3, antialias: false },
  medium: { tier: 'medium', dprRange: [1, 1.5], stars: 3200, dust: 520, sparks: 640, swarm: 18, streaks: 480, fragments: 40, clouds: 28, bloom: true, nebulaOctaves: 4, antialias: false },
  high: { tier: 'high', dprRange: [1, 2], stars: 5200, dust: 900, sparks: 1000, swarm: 28, streaks: 800, fragments: 64, clouds: 40, bloom: true, nebulaOctaves: 5, antialias: true },
}

export function detectTier(): QualityTier {
  if (typeof navigator === 'undefined') return 'medium'
  const params = new URLSearchParams(location.search)
  const forced = params.get('quality')
  if (forced === 'low' || forced === 'medium' || forced === 'high') return forced

  const cores = navigator.hardwareConcurrency || 4
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4
  const coarse = matchMedia('(pointer: coarse)').matches
  const pixels = screen.width * screen.height * Math.min(devicePixelRatio || 1, 3) ** 2

  let score = 0
  if (cores >= 8) score += 2
  else if (cores >= 6) score += 1
  if (memory >= 8) score += 2
  else if (memory >= 4) score += 1
  if (!coarse) score += 1
  if (pixels > 8_000_000 && coarse) score -= 1 // very dense phone screens are fill-rate bound

  if (score >= 4) return 'high'
  if (score >= 2) return 'medium'
  return 'low'
}

export function getProfile(tier: QualityTier): QualityProfile {
  return PROFILES[tier]
}
