# Imagined couple scenes — prompts and workflow

The Phase 2 journey is built from `src/phase2/memories.ts`. Every entry becomes a stop on the
camera path, a frame that dissolves into light, and a place on the finale heart. Adding generated
scenes needs **no code changes**: only images and one line each in `memories.ts`.

## Why these were not generated automatically

No image tool available in this project could take the two of you as an identity reference:

- The text-to-image tool available here (`generate_image`) accepts **only a text prompt**. Without
  a reference photo it would invent two new people.
- Reference-capable models were not connected to this project, and uploading private photos to a
  third-party account was not appropriate without your explicit choice of service.

So the site currently uses only your real photographs, presented in cinematic 3D environments,
exactly as the brief's fallback asks.

## How to generate them yourself (recommended)

Use a tool that supports **identity / face reference** with two people, e.g. an image model with
multi-image reference ("use the people from images 1 and 2"), or a face-ID workflow.

1. Give it **both** source photographs from `photos-source/` (higher resolution is better).
2. Use the prompts below. Generate several per scene and keep only results where **both faces are
   clearly recognisable**. Reject anything with changed face shape, age, skin tone, extra fingers
   or plastic skin. It is better to have 6 faithful images than 15 doubtful ones.
3. Save the chosen files as `generated-source/g01.png`, `g02.png`, … (this folder is git-ignored).
4. Run `node scripts/process-generated.mjs`. It writes optimised WebP/AVIF files and a small frame
   texture to `public/memories/generated/` and prints one `artwork(...)` line per image.
5. Paste those lines into `MEMORIES` in `src/phase2/memories.ts` where you want them in the
   story, and set the title, caption and zone (`flowerGarden`, `moonGarden`, `sunset`,
   `floatingIsland`, `butterflyGarden`). Captions should stay generic (feelings, not events).

Generated entries are shown with a small "imagined scene" label so they are never presented as
real moments.

## Shared prompt suffix (append to every prompt)

> Photorealistic professional photograph of the two people from the reference images, exactly
> preserving both of their faces, face shapes, eyes, noses, lips, skin tones, hairstyles, ages and
> body proportions. Natural relaxed expressions, natural skin texture (no smoothing, no beauty
> filter), anatomically correct hands. Cinematic lighting, shallow depth of field, 35mm or 85mm
> lens look. No text, no watermark, no logos.

Negative prompt (if supported): `different face, face swap, plastic skin, airbrushed, cartoon,
anime, painting, CGI, deformed hands, extra fingers, distorted eyes, text, watermark`.

## The 15 scenes

| # | Scene | Prompt (plus the shared suffix) | Suggested zone |
|---|-------|----------------------------------|----------------|
| 1 | Golden hour love | The couple walking side by side through tall grass at golden hour, warm low sun behind them, rim light in their hair, medium-wide shot from slightly in front. | sunset |
| 2 | Rainy romance | The couple standing close under one umbrella on a city street in gentle rain at night, warm street lights reflecting on the wet road, bokeh, medium shot. | moonGarden |
| 3 | Moonlight garden | The couple standing together in a garden of lavender at night under soft moonlight, glowing fireflies around them, cool blue and lavender tones, full-body shot. | moonGarden |
| 4 | Beach evening | The couple walking barefoot along the shoreline at sunset, gentle waves at their feet, warm orange sky, wide shot from a low angle. | sunset |
| 5 | Winter romance | The couple walking through a misty winter landscape in elegant coats and scarves, soft diffused light, pine trees fading into mist, three-quarter shot. | floatingIsland |
| 6 | Royal romance | The couple in elegant formal outfits in a grand palace hall with arches and warm chandeliers, standing together, symmetrical composition, cinematic. | floatingIsland |
| 7 | Flower garden | The couple surrounded by pink and purple flowers in soft daylight, natural candid moment, medium shot at eye level. | flowerGarden |
| 8 | Starlight moment | The couple standing together beneath a breathtaking star-filled night sky with a faint Milky Way, lit softly by a warm lantern, wide shot. | moonGarden |
| 9 | Cinematic close-up | An emotional close-up portrait of the couple, faces close together, soft window light, very shallow depth of field, 85mm. | butterflyGarden |
| 10 | Dream dimension | The couple standing together on a floating island with waterfalls, glowing flowers and butterflies, lavender and pink cosmic sky, photorealistic fantasy photography, wide shot. | floatingIsland |
| 11 | Traditional romance | A portrait of the couple in elegant traditional Indian clothing (silk saree and veshti/kurta), warm natural light, temple-courtyard or garden background, medium shot. | flowerGarden |
| 12 | Candid moment | A natural candid photograph of the couple laughing together, relaxed body language, outdoor café or park, documentary style, 35mm. | sunset |
| 13 | Flower petals | The couple standing together while pink flower petals float gently around them, soft backlight, cinematic slow-motion feel, medium shot. | flowerGarden |
| 14 | Magical butterfly moment | The couple in a magical garden at dusk while softly glowing butterflies fly around them, pink and lavender light, medium-wide shot. | butterflyGarden |
| 15 | Final forever | A breathtaking cinematic portrait of the couple together in soft golden light, gentle smiles, warm emotional atmosphere, medium close-up. | sunset |

Vary orientation (landscape and portrait both work: frames adapt to each image's aspect ratio).

## Funny and playful scenes

Light-hearted moments to break up the cinematic ones. Use the same workflow and the same
identity rules: keep only results where **both faces are clearly recognisable**. For these,
replace "Natural relaxed expressions" in the shared suffix with **"Natural, genuine, playful
expressions (real laughter, teasing smiles), not exaggerated or cartoonish."**

Save them as `generated-source/f01.png`, `f02.png`, … so they stay separate from the `g` scenes.
The ready-made captions below are generic teasing lines, not claims about real events. Change
them freely in `memories.ts`.

| # | Scene | Prompt (plus the shared suffix, with the playful change) | Caption idea | Zone / theme |
|---|-------|-----------------------------------------------------------|--------------|--------------|
| F1 | The fry thief | The couple sharing a plate of fries at a cosy café table; she is sneakily stealing a fry from his side while he pretends to be shocked, warm interior light, medium shot. | Love is letting you steal my fries. Mostly. | sunset / goldenSunset |
| F2 | Blanket hog | The couple on a sofa at night under one blanket; she has wrapped almost all of it around herself like a burrito, he is left with a tiny corner and laughing, warm lamp light, wide shot. | You stole the blanket and my heart. Only one comes back. | moonGarden / moonGarden |
| F3 | Selfie attempt #37 | The couple taking a selfie outdoors, the man is mid-blink with a silly half-smile while she looks perfect and laughs at the phone screen, golden afternoon light, close-up from the phone's point of view. | Selfie attempt #37. Still my favourite. | sunset / goldenSunset |
| F4 | Umbrella fail | The couple caught in sudden rain, their umbrella blown inside-out, both laughing hard and getting wet, city street lights, cinematic rain, medium shot. | Even the bad weather looks good with you. | moonGarden / rainyLights |
| F5 | Cooking chaos | The couple in a home kitchen covered in flour, she has dabbed flour on his nose, both laughing, slightly messy counter with a bowl and dough, soft daylight, medium shot. | The recipe failed. The date didn't. | flowerGarden / goldenSunset |
| F6 | Ice-cream ambush | The couple walking with ice-cream cones; he is trying to take a bite of hers and she pulls it away, playful chase energy, sunny park, medium-wide shot. | Ask before you bite. (You never ask.) | flowerGarden / goldenSunset |
| F7 | The piggyback | The man giving her a piggyback ride along a garden path, both laughing, he looks pretend-exhausted, soft evening light, full-body shot. | My favourite workout. | butterflyGarden / moonGarden |
| F8 | Photobombed | The couple posing for a sweet photo in a garden while a curious cat or dog leans into the frame between them, both reacting with surprised laughs, natural light. | Third wheel, fully committed. | butterflyGarden / moonGarden |
| F9 | Dance-floor disaster | The couple dancing in their living room at night, he is attempting a dramatic dip and both are losing balance mid-laugh, fairy lights in the background, motion blur on the edges. | Two left feet, one happy heart. | moonGarden / rainyLights |
| F10 | Forehead flick | A close, sweet moment where she playfully flicks his forehead and he squints with a grin, soft window light, shallow depth of field, close-up. | Annoying you is my love language. | butterflyGarden / moonGarden |

Zones available: `flowerGarden`, `moonGarden`, `sunset`, `floatingIsland`, `butterflyGarden`.
Themes (used by the 2D fallback): `moonGarden`, `goldenSunset`, `rainyLights`.

A playful image works best placed between two cinematic ones, so the journey keeps its emotion
and gets a smile in the middle. A good rhythm is one funny scene after every two or three others.
