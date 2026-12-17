/**
 * Prepares the couple photographs for Phase 2.
 *   photos-source/N.jpg  (untouched originals, portrait screenshots with black bars)
 *   -> public/memories/original/N.jpg      the original, only rotated upright and with the black bars cropped
 *   -> public/memories/enhanced/N-{1280,2048}.webp / N-1280.avif   conservative enhancement
 *   -> public/memories/frame/N.webp        small texture for the 3D memory frames
 *
 * Enhancement is deliberately classical and global (no AI face reconstruction, no skin smoothing):
 * Lanczos upscale, a light median to soften JPEG blocking, a moderate unsharp mask, and a small
 * exposure/contrast correction. Faces are never retouched or regenerated.
 *
 * Run: node scripts/process-photos.mjs
 */
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'

// rotate: degrees clockwise to make the photo upright. tone: [brightness, saturation, gamma-ish linear a, b]
const PHOTOS = [
  { id: '1', rotate: 270, brightness: 1.04, saturation: 1.04, contrast: 1.05 },
  { id: '2', rotate: 90, brightness: 1.0, saturation: 1.05, contrast: 1.06 },
  { id: '3', rotate: 90, brightness: 1.02, saturation: 1.03, contrast: 1.05 },
]
const CROP = { left: 0, top: 116, width: 590, height: 1048 }

for (const d of ['original', 'enhanced', 'frame']) mkdirSync(`public/memories/${d}`, { recursive: true })

for (const p of PHOTOS) {
  const upright = await sharp(`photos-source/${p.id}.jpg`).extract(CROP).rotate(p.rotate).toBuffer()
  await sharp(upright).jpeg({ quality: 95, mozjpeg: true }).toFile(`public/memories/original/${p.id}.jpg`)

  const { width, height } = await sharp(upright).metadata()
  const c = p.contrast
  const enhanced = await sharp(upright)
    .resize(width * 2, height * 2, { kernel: 'lanczos3' })
    .median(3)
    .sharpen({ sigma: 1.1, m1: 0.5, m2: 1.4, x1: 2, y2: 8, y3: 12 })
    .linear(c, -(128 * c - 128)) // contrast around mid-grey
    .modulate({ brightness: p.brightness, saturation: p.saturation })
    .toBuffer()

  for (const w of [1280, 2048]) {
    await sharp(enhanced).resize({ width: w }).webp({ quality: 86, smartSubsample: true }).toFile(`public/memories/enhanced/${p.id}-${w}.webp`)
  }
  await sharp(enhanced).resize({ width: 1280 }).avif({ quality: 60 }).toFile(`public/memories/enhanced/${p.id}-1280.avif`)
  await sharp(enhanced).resize({ width: 768 }).webp({ quality: 82 }).toFile(`public/memories/frame/${p.id}.webp`)
  console.log('processed', p.id, `${width}x${height} -> ${width * 2}x${height * 2}`)
}
