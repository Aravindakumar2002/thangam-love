# HARSU — Dream Dimension

A cinematic 3D entrance for Harsu's birthday site, all procedural (no model, image or audio downloads). It plays as **one unbroken camera shot through one world**: deep space high above, a sea of clouds below it, and the Dream Dimension below the clouds. There are no white flashes or scene cuts; she taps only twice (*Touch the light*, *Enter your world*). Its six parts:

1. **The Awakening:** near-black, a tiny star, a deep starfield and nebula revealed while the camera travels forward. *Touch the light*: it swells, bursts into particles and pulls the camera in.
2. **The Fall:** the view tips down and the camera really drops onto the clouds far below: a luminous rift, stars stretching into trails, clouds and crystal fragments rushing past, butterflies falling alongside. It slows to a soft stop just above the sea of clouds.
3. **The Butterfly Guides:** a hero butterfly rises out of a sea of clouds and others appear one by one. Tap one and it approaches, circles you, releases sparks and returns, while its neighbours scatter and flutter. After a while the guides dive into the clouds and the camera follows them down.
4. **The Dream Dimension:** the camera comes out of the clouds into a wide reveal of floating islands, waterfalls flowing into the sky, giant glowing flowers, distant spires and golden rings, floating crystal formations, and a butterfly pathway. The camera glides through the world, and floating motes swirl away from your finger. Drag to explore.
5. **Harsu's Arrival:** the camera approaches the hero island, the butterflies gather around a light, and **HARSU** forms out of particles. *Welcome to your Dream Dimension.* Then **Enter your world** opens a portal around the light and the camera glides in close.
6. **The Butterfly Encounter:** the light pours out, night falls over the island and a crystal rises where the light was. One butterfly appears far away and flies toward you on a curved path, slowing as it comes. It lands on a crystal just in front of you, closes its wings, pauses, then slowly spreads them as a light sweeps across. Thousands of particles burst from the wings (some form a halo, many drift past you), and the words appear: *Somewhere between a dream and a beautiful reality...* / *A whole universe was waiting to welcome you.* / **HARSU ♥** / *You make this little universe more beautiful.* **Continue** finishes the entrance.

## Chapter II — Our Love Story (Phase 2)

Mounted by `src/App.tsx` when the entrance calls `onComplete` (after *Enter your world* → the butterfly encounter → *Continue*). Lives in `src/phase2/`, in its own code-split chunks (prefetched while Phase 1 plays).

**One continuous journey.** The camera follows a single path through one universe (`journey.ts`). The 3D scene is never reloaded:

1. **Enter**: the camera flies in from deep space, butterflies lead the way, and *Welcome to our little universe…* appears (with a *Skip intro* control).
2. **Memories**: each memory floats in a glass frame at its own stop, with varied sizes and camera angles. The camera arrives and the caption appears, with *Back / View photo / Continue* buttons; swiping left/right does the same. *Continue* melts the frame into particles coloured from the photograph itself, and the camera travels on.
3. **The dream world**: between memories the path passes a glowing flower garden, a moonlit garden, a golden sunset, floating islands with waterfalls and a butterfly garden. Sky colour, sun/moon, fog and light blend continuously between zones (`sampleEnv`).
4. **Finale**: butterflies gather, every memory re-forms as a glowing frame, and they move into a heart-shaped constellation. Then *Every moment with you becomes a beautiful memory…*, **HARSU ❤️** and *Happy Birthday, My Love.* *Relive our memories* restarts the journey without reloading anything. *Skip to the end* is available throughout.

The list in `memories.ts` drives everything: the stops, the zones, the finale heart. Adding an entry adds a stop.

**Music** (`audio/loveScore.ts`) is an original score synthesised with Web Audio:
- piano arpeggios, a bansuri-style flute with gliding ornaments, a tanpura-like drone, strings and bells;
- the melody was written for this site, there are no audio files, and nothing needs a licence;
- one instance plays across the whole chapter, the strings swell gently as the journey goes on (`setEnergy`), and it crescendos for the finale;
- it starts only after a tap; Phase 1's sound fades out as this music fades in; the top-right button mutes and unmutes it.

**Performance**:
- The Phase 1 nebula shader is baked once into two cube maps (`three/BakedSky.tsx`). Measured on a desktop GPU at the same resolution, the sky went from about 16 ms per frame to about 3 ms.
- Every shader is compiled with `compileAsync` before the journey starts.
- All particles are `BufferGeometry` driven by shaders, and the butterflies are one `InstancedMesh`. There are no shadows: one hemisphere light and one key light.
- Frame textures are decoded off the main thread (`ImageBitmapLoader`) and uploaded ahead of time. Only the current and next memory load.
- The 3D canvas stops rendering while the full-screen photo covers it, and when the tab is hidden.
- Adaptive DPR is used; bloom is switched off at most once, as a last resort.
- No `backdrop-filter` and no animated shadows over the canvas.
- Each device tier has its own budget (`three/journeyQuality.ts`).

Reduced motion shortens the moves and calms the effects. Without WebGL the same journey plays in 2D, with painted environments (`ui/FlatStage.tsx`, `ui/AmbientBackdrop.tsx`).

`?chapter=love` opens Phase 2 directly, `&nowebgl` forces the 2D version, and `&quality=low|medium|high` forces a tier.

### Photos

`photos-source/` holds the untouched originals (git-ignored). `node scripts/process-photos.mjs` (uses `sharp`, a dev dependency) writes:

- `public/memories/original/N.jpg`: the original, only rotated upright with the black bars cropped
- `public/memories/enhanced/N-{1280,2048}.webp`, `N-1280.avif`: a conservative, global enhancement (2× Lanczos upscale, light median against JPEG blocking, moderate unsharp mask, small contrast/exposure correction). No face retouching, smoothing or AI reconstruction.
- `public/memories/frame/N.webp`: small textures for the 3D frames

### Cartoon scenes

Six original cartoons of Mishti (an orange tabby cat) and Pori (a little lavender mouse) in playful, slapstick-romance moments: the chase, cheese for two, the pillow bonk, the ice-cream thief, the blanket burrito, and the truce on the moon. The characters are original, not taken from any existing cartoon. `node scripts/render-cartoons.mjs` draws them as SVG and writes WebP/AVIF files to `public/memories/cartoon/`. In `memories.ts` they sit between the photographs and are labelled "cartoon". With more than six memories, the finale heart switches to a halo of frames on wide screens and rows of three on phones.

### Imagined scenes (not generated yet)

No couple scenes have been generated. No tool available to this project could use the two photographs as an identity reference, and a text-only generator would have invented different faces. `docs/IMAGE_GENERATION.md` has prompts for 15 scenes and the workflow:

1. Generate them with an identity-reference tool and keep only faithful results.
2. Put them in `generated-source/`, which is git-ignored.
3. Run `node scripts/process-generated.mjs`.
4. Paste the printed lines into `memories.ts`.

Generated entries are labelled "imagined scene". Captions are generic feelings, not dates or events.

## Chapter III — The Birthday Celebration (Phase 3)

Continues from the end of Phase 2: the finale's **Continue to your celebration ✨** button. Phase 3 is prepared behind the Phase 2 heart (its shaders are compiled first), then cross-fades in; Phase 2 is unmounted afterwards. It runs inside the same Phase 2 host, so the music is one uninterrupted score.

1. **The castle.** Butterflies lead the way across a glowing bridge to a floating birthday castle (islands, waterfalls, glowing flowers, gold trim, fireflies). The doors open, light spreads, and *"Tonight, this entire universe belongs to you…"* / *"Welcome to your birthday celebration, Harsu ❤️"*.
2. **The cake.** A three-tier cake (glaze, cream borders, gold pearls, roses, seven candles). *"Today is all about YOU…"*, *"Make a wish, my girl…"*, then **tap anywhere** (or Enter / Space) to blow: the flames lean, go out from the middle, smoke rises, sparks and butterflies burst out, the lights warm up. No microphone. Then *"May every little wish in your heart come true…"*.
3. **The gift.** A floating lavender box with a gold ribbon. **Tap to open**: it comes closer, the ribbon unwraps, the lid opens, golden light and thousands of particles fly around the camera and become a heart; the box melts away. *"If I could, I would wrap the whole universe and give it to you…"*.
4. **The letter.** The full letter (exact text in `src/phase3/letter.ts`) on paper, written paragraph by paragraph, with falling petals. It scrolls, follows the newest line unless she scrolls back, and has **Show the whole letter** and **Continue**. Music is lowered and gets a soft ambience; it never restarts.
5. **The sky.** The camera pulls back over the castle; particles rise into a heart, a constellation traces it, gentle fireworks, the castle lights up, and the heart becomes **HARSU ❤️** in gold 3D letters. Then the four lines and **HAPPY BIRTHDAY, MY LOVE ❤️**, with *Replay the finale*, *Celebrate again* and *Start from the very beginning* (no page reload).

Testing: `?chapter=celebration` opens Phase 3 directly; add `&nowebgl` for the 2D version, `&quality=low|medium|high` to force a tier.

**Performance:** one canvas; the castle, cake and gift are merged or instanced geometry; all particle effects (heart, gift burst, fireworks pool, flames, smoke, motes, halo) are single `Points` with GPU shaders; butterflies and petals are one `InstancedMesh` each; animation runs in GSAP and `useFrame` refs, not React state. Budgets per quality tier are in `src/phase3/three/quality3.ts`, DPR adapts with a performance monitor, bloom turns off on struggling devices, rendering pauses when the tab is hidden, and all GPU resources are disposed on exit. Code lives in `src/phase3/`.

**Fonts:** Dancing Script (letter) via `@fontsource/dancing-script`, SIL Open Font License.

## The secret door 🔐 (password screen)

The site opens on "A Little Secret ❤️". It asks for the date of our first outing in DD/MM/YYYY
form (dashes and dots work too). The birthday experience opens in the same page only after a
correct answer.

**How it protects the site:**
- The answer is checked on the server and is never in the code.
- The server keeps only a keyed hash of it, in environment variables.
- A correct answer gets a signed, HttpOnly session cookie that lasts 6 hours.
- `middleware.ts` (Vercel) requires that cookie for every file except the door itself: the page,
  `/gate/*` and `/api/unlock`. Photos, the app's code and fonts can't be opened directly.
- Nothing goes into localStorage or sessionStorage.
- Wrong answers are slowed down and limited to 6 tries per 10 minutes per visitor.

Code: `server/gate.ts` (the checks), `middleware.ts` (Vercel), `src/gate/` (the screen),
`vite.config.ts` (the same checks on the local dev and preview servers).

### Setting it up on Vercel

1. Make the two secrets (the date is typed in, never saved in the code):
   `node scripts/gate-secret.mjs --write`. This prints them and also writes them to `.env.local`
   (git-ignored) for local testing.
2. In Vercel, open Project → Settings → Environment Variables and add `GATE_SECRET` and
   `GATE_ANSWER_MAC` with those values (Production and Preview). Redeploy.
3. Recommended: add one rate-limit rule in Firewall (it's free on Hobby). Match the path
   `/api/unlock`, count by IP, allow 10 requests per 1 minute, and respond 429. The limit in the
   code is per server instance; this rule counts across all of them.
4. Without the two variables the door stays shut ("isn't set up yet"), so nothing is ever left
   open by mistake.

To change the date, or to sign everyone out, run the script again and update both variables.

Locally, `npm run preview` locks everything exactly like Vercel does. `npm run dev` checks the
answer and locks the photos, but the dev server still serves source files.

**Limits:** the door is only as strong as its host. On Vercel with the middleware, the files are
locked. On a plain static host (no middleware) the screen would not open at all, because there
is no server to check the answer. A date also has only a few thousand possible values, which is
why the rate limiting matters.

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
- **Performance:** quality tier from device signals, DPR caps per tier, drei `PerformanceMonitor` lowers DPR and then disables bloom, rendering pauses when the tab is hidden, three.js is code-split behind the loading screen, and every part of the world is loaded and its shaders compiled behind the loading screen, so nothing loads or compiles mid-journey. Lights are one persistent rig (`src/lib/lighting.ts`) tweened between moods, never added or removed.

## Assets & licenses

- Fonts: Cormorant Garamond via `@fontsource/cormorant-garamond` and Dancing Script via `@fontsource/dancing-script` (both SIL Open Font License), bundled locally.
- Everything else (sky, stars, butterflies, islands, clouds, sound) is generated in code.
