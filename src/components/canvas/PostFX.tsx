import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Bloom, DepthOfField, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode, type DepthOfFieldEffect } from 'postprocessing'
import { pose } from '../three/encounter/CinematicButterfly'
import { focus } from '../../lib/focus'
import { useQuality } from './QualityContext'

/**
 * Subtle cinematic post: bloom on emissive highlights, ACES tone mapping, soft vignette.
 * During the butterfly encounter a depth of field racks focus onto the butterfly as it approaches.
 * The effect chain never changes (changing it would recompile mid-shot); focus.amount fades it in.
 */
export default function PostFX() {
  const q = useQuality()
  const bokeh = q.tier === 'high' ? 4 : 2.6
  const dof = useRef<DepthOfFieldEffect>(null)
  const vignette = useRef<{ darkness: number } | null>(null)
  useFrame(() => {
    const d = dof.current
    if (d) {
      d.target?.copy(pose.position)
      d.bokehScale = bokeh * focus.amount
    }
    if (vignette.current) vignette.current.darkness = 0.72 + 0.13 * focus.amount
  })
  return (
    <EffectComposer multisampling={0}>
      <Bloom mipmapBlur intensity={0.85} luminanceThreshold={0.62} luminanceSmoothing={0.25} radius={0.72} />
      <DepthOfField ref={dof} target={[0, 0, -3]} worldFocusRange={0.9} bokehScale={0} resolutionScale={0.5} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette ref={vignette as never} eskil={false} offset={0.22} darkness={0.72} />
    </EffectComposer>
  )
}
