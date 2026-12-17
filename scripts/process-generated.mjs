/**
 * Optimises imagined (AI-generated) couple scenes for the Phase 2 journey.
 *   generated-source/<id>.(png|jpg|webp)   your reviewed generations (git-ignored, kept untouched)
 *   -> public/memories/generated/<id>-{1280,2048}.webp, <id>-1280.avif   full-screen view
 *   -> public/memories/generated/frame/<id>.webp                          768px texture for the 3D frame
 *
 * No retouching: only resizing (never upscaling past the source) and compression.
 * It prints an `artwork(...)` line per image to paste into src/phase2/memories.ts.
 *
 * Run: node scripts/process-generated.mjs
 */
import sharp from 'sharp'
import { mkdirSync, readdirSync } from 'node:fs'
import { extname, basename } from 'node:path'

const SRC = 'generated-source'
const OUT = 'public/memories/generated'
mkdirSync(SRC, { recursive: true })
mkdirSync(`${OUT}/frame`, { recursive: true })

const files = readdirSync(SRC).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).sort()
if (!files.length) console.log(`No images in ${SRC}/ yet. Put your generated images there (f01.png, f02.png, ...) and run this again.`)

for (const f of files) {
  const id = basename(f, extname(f))
  const src = sharp(`${SRC}/${f}`).rotate() // honour EXIF orientation
  const { width, height } = await src.metadata()
  const fit = (w) => Math.min(w, width)
  for (const w of [1280, 2048]) {
    await sharp(`${SRC}/${f}`).rotate().resize({ width: fit(w) }).webp({ quality: 86, smartSubsample: true }).toFile(`${OUT}/${id}-${w}.webp`)
  }
  await sharp(`${SRC}/${f}`).rotate().resize({ width: fit(1280) }).avif({ quality: 60 }).toFile(`${OUT}/${id}-1280.avif`)
  await sharp(`${SRC}/${f}`).rotate().resize({ width: fit(768) }).webp({ quality: 82 }).toFile(`${OUT}/frame/${id}.webp`)
  console.log(`artwork('${id}', ${width}, ${height}, 'Title', 'A gentle caption.', 'sunset', 'goldenSunset'),`)
}
