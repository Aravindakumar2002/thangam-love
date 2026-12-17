/**
 * Prepares the five "crazy gang" friendship photos for the bonus chapter.
 *   photos-source/gang/srcN.jpeg   untouched copies of the WhatsApp images (never modified)
 *   -> public/gang/N-{720,1080}.webp   upright, phone UI cropped, gently enhanced
 *   -> public/gang/N-thumb.webp                    small copy for the collage
 *
 * The enhancement is classical and global only: Lanczos upscale, a light median against JPEG
 * blocking, a moderate unsharp mask and a small exposure/contrast lift. Nobody's face is
 * retouched, reshaped or regenerated, and the filters/stickers that are part of the memory stay.
 * Where a screenshot's own controls sit inside the picture (the Snapchat name, the video
 * call window) they are kept: cropping them would cut into the people.
 *
 * N is the order in the chapter (it matches the captions in src/bonus/content.ts).
 * Run: node scripts/process-gang.mjs
 */
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'

// crop is in the original 590x1280 screenshot, before rotating; rotate is degrees clockwise
const PHOTOS = [
  // 1 · the FaceTime call: crop the status bar and the camera notch
  { n: 1, src: 'src3', crop: { left: 0, top: 86, width: 590, height: 1194 }, rotate: 0, brightness: 1.03, contrast: 1.04, saturation: 1.03 },
  // 2 · a video still filmed sideways: crop the Photos app bars and the player, turn it upright
  { n: 2, src: 'src2', crop: { left: 0, top: 160, width: 590, height: 822 }, rotate: 270, brightness: 1.05, contrast: 1.05, saturation: 1.04 },
  // 3 · the two besties, filmed sideways: crop the black bars, turn it upright
  { n: 3, src: 'src1', crop: { left: 0, top: 116, width: 590, height: 1048 }, rotate: 270, brightness: 1.06, contrast: 1.05, saturation: 1.03 },
  // 4 · the googly-eye filter: crop the status bar and Snapchat's reply bar
  { n: 4, src: 'src0', crop: { left: 0, top: 160, width: 590, height: 812 }, rotate: 0, brightness: 1.02, contrast: 1.04, saturation: 1.02 },
  // 5 · the office candid: crop the black bars
  { n: 5, src: 'src4', crop: { left: 0, top: 116, width: 590, height: 1048 }, rotate: 0, brightness: 1.04, contrast: 1.05, saturation: 1.03 },
]

mkdirSync('public/gang', { recursive: true })
const sizes = []
for (const p of PHOTOS) {
  const upright = await sharp(`photos-source/gang/${p.src}.jpeg`).extract(p.crop).rotate(p.rotate).toBuffer()
  const { width, height } = await sharp(upright).metadata()
  const c = p.contrast
  const enhanced = await sharp(upright)
    .resize(width * 2, height * 2, { kernel: 'lanczos3' })
    .median(3)
    .sharpen({ sigma: 1.0, m1: 0.45, m2: 1.2, x1: 2, y2: 7, y3: 10 })
    .linear(c, -(128 * c - 128))
    .modulate({ brightness: p.brightness, saturation: p.saturation })
    .toBuffer()
  const long = Math.max(width, height) * 2
  const at = (w) => (width >= height ? { width: Math.round((w * width * 2) / long) } : { height: Math.round((w * height * 2) / long) })
  await sharp(enhanced).resize(at(1080)).webp({ quality: 84, smartSubsample: true }).toFile(`public/gang/${p.n}-1080.webp`)
  await sharp(enhanced).resize(at(720)).webp({ quality: 82, smartSubsample: true }).toFile(`public/gang/${p.n}-720.webp`)
  await sharp(enhanced).resize(at(360)).webp({ quality: 74 }).toFile(`public/gang/${p.n}-thumb.webp`)
  sizes.push(`${p.n}: ${width}x${height}`)
}
console.log('aspect (w x h):', sizes.join(', '))
