# HARSU — Dream Dimension

A cinematic 3D entrance for Harsu's birthday site. Six scenes, all procedural (no model, image or audio downloads):

1. **The Awakening:** near-black, a tiny star, a deep starfield and nebula revealed while the camera travels forward. *Touch the light* to set off a light pulse and a particle explosion.
2. **The Fall:** the universe opens beneath you: a tilt into a luminous rift, stars stretching into trails, clouds and crystal fragments rushing past, butterflies falling alongside. It slows to a soft stop.
3. **The Butterfly Guides:** a hero butterfly rises out of a sea of clouds and others appear one by one. Tap one and it approaches, circles you, releases sparks and returns, while its neighbours scatter and flutter.
4. **The Dream Dimension:** a wide crane reveal of floating islands, waterfalls flowing into the sky, giant glowing flowers, distant spires and golden rings, floating crystal formations, and a butterfly pathway. The camera glides through the world, and floating motes swirl away from your finger. Drag to explore.
5. **Harsu's Arrival:** the camera approaches the hero island, the butterflies gather around a light, and **HARSU** forms out of particles. *Welcome to your Dream Dimension.* Then **Enter your world** opens a portal around the light and the camera dives through it.
6. **The Butterfly Encounter:** through the portal, in the dark, one butterfly appears far away and flies toward you on a curved path, slowing as it comes. It lands on a crystal just in front of you, closes its wings, pauses, then slowly spreads them as a light sweeps across. Thousands of particles burst from the wings (some form a halo, many drift past you), and the words appear: *Somewhere between a dream and a beautiful reality...* / *A whole universe was waiting to welcome you.* / **HARSU ♥** / *You make this little universe more beautiful.* **Continue** finishes the entrance.

## Run

```powershell
npm install
npm run dev        # http://localhost:5173
npm run typecheck
npm run build      # outputs dist/
npm run preview    # serve the production build
```

Useful URL flags:

- `?quality=low|medium|high` forces a quality tier.
- `?nowebgl` shows the WebGL-less fallback.
- `?scene=butterflies|dreamWorld|finalReveal|encounter|falling` jumps to a scene (**dev server only**).

## Controls

Sound (mute everything), Music (generative background music on or off), Quality (Auto / Low / Med / High, saved on the device), Gentle motion, Tilt to look (touch devices, asks permission), and Skip intro.

All audio is synthesised with Web Audio: an ambient pad, a slowly wandering pentatonic melody, chimes, wind and whooshes, wing flutters, and the reveal swell. There are no audio files, so there is nothing to license. Nothing plays before the first tap.

## Hooking up the next chapter

```tsx
<DreamDimensionEntrance onComplete={() => showChapterTwo()} />
```

`onComplete` fires exactly once, after Continue at the end of the butterfly encounter (or Skip).

The encounter butterfly is fully procedural: articulated body, legs and antennae, and four separately hinged wings whose patterns are painted at runtime (no model or image files). Its code lives in `src/components/three/encounter/`, `src/scenes/EncounterScene.tsx` and `src/timelines/encounterTimeline.ts`. See `src/App.tsx`.

## Architecture

```
src/
  experience/DreamDimensionEntrance.tsx  public component: loading, canvas, overlay, fallback, onComplete
  state/sceneMachine.ts     typed state machine: awakening → falling → butterflies → dreamWorld → finalReveal → complete
  state/uiStore.ts          prompts / CTAs / pulse + scene action registry
  state/settingsStore.ts    sound, gentle motion, orientation, adaptive DPR/bloom
  lib/                      quality tiers, input (drag/tap/keys/orientation), Web Audio, textures, cinematic rig
  timelines/                GSAP timelines per scene (all tween plain objects, killed on unmount)
  shaders/                  GLSL (WebGL1-compatible)
  scenes/                   AwakeningScene, FallingScene, ButterflyScene, DreamWorldScene, FinalRevealScene
  components/canvas/        SceneCanvas, SceneManager, CameraRig, AtmosphereSync, PostFX
  components/three/         Butterfly, ButterflySwarm, StarField, FloatingParticles, FloatingIslands, Clouds,
                            LightStreaks, Fragments, GlowFlowers, Waterfall, Structures, LightOrb, ParticleText, Sparks
  components/ui/            LoadingScreen, SceneControls, SoundControls, ExperienceOverlay, WebGLFallback
```

- **No per-frame React state.** GSAP tweens the `rig` / `atmosphere` / `fall` objects, and `useFrame` reads them.
- **Transitions are guarded.** `transition(from, …)` succeeds only if `from` is the current phase and nothing else is in flight, so double taps are ignored.
- **Butterflies** share one geometry and one shader material. Each swarm is a single `InstancedMesh`. Wing flapping runs in the vertex shader; per-instance flap and glow ride on `instanceColor`. Trails come from one pooled GPU particle system.
- **Performance:** quality tier from device signals, DPR caps per tier, drei `PerformanceMonitor` lowers DPR and then disables bloom, rendering pauses when the tab is hidden, three.js is code-split behind the loading screen, and scenes 4–5 are lazy-loaded and prefetched.

## Assets & licenses

- Font: Cormorant Garamond via `@fontsource/cormorant-garamond` (SIL Open Font License), bundled locally.
- Everything else (sky, stars, butterflies, islands, clouds, sound) is generated in code.
