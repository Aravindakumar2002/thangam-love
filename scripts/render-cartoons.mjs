/**
 * Original cartoon scenes for the Phase 2 journey: "Mishti" (an orange tabby cat) and "Pori"
 * (a little lavender mouse with a flower on her ear) in slapstick-romance moments.
 * Original characters drawn here as SVG — not based on any existing cartoon's characters or art.
 *
 *   -> public/memories/cartoon/<id>-{1280,2048}.webp, <id>-1280.avif   full-screen view
 *   -> public/memories/cartoon/frame/<id>.webp                         768px texture for the 3D frame
 *
 * Run: node scripts/render-cartoons.mjs [--svg]   (--svg also writes the raw SVGs for inspection)
 */
import sharp from 'sharp'
import { mkdirSync, writeFileSync } from 'node:fs'

const W = 1600
const H = 900
const OUT = 'public/memories/cartoon'
mkdirSync(`${OUT}/frame`, { recursive: true })

// ---------------------------------------------------------------- palette
const C = {
  ink: '#3a2340',
  cat: '#f4a259',
  catDark: '#d97a35',
  cream: '#fff1dc',
  pink: '#ff8fb1',
  pinkSoft: '#ffc2d4',
  mouse: '#c3b3dc',
  mouseDark: '#9d8bbd',
  mouseBelly: '#f1eafa',
  red: '#ff4d6d',
  gold: '#ffd166',
}
const Sw = (w) => `stroke="${C.ink}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`
const S = Sw(5)

// ---------------------------------------------------------------- small shapes
const HEART = 'M0,0.35 C-0.5,0 -0.56,-0.44 -0.26,-0.5 C-0.1,-0.53 0,-0.42 0,-0.3 C0,-0.42 0.1,-0.53 0.26,-0.5 C0.56,-0.44 0.5,0 0,0.35Z'
const heart = (x, y, s, fill = C.red, extra = '') =>
  `<path d="${HEART}" transform="translate(${x} ${y}) scale(${s})" fill="${fill}" ${extra}/>`
const heartInk = (x, y, s, fill = C.red) =>
  `<path d="${HEART}" transform="translate(${x} ${y}) scale(${s})" fill="${fill}" stroke="${C.ink}" stroke-width="${5 / s}" stroke-linejoin="round"/>`
const sparkle = (x0, y0, r0, fill = '#fff', o = 1) => {
  const x = +x0, y = +y0, r = +r0
  return   `<path d="M${x},${y - r} Q${x + r * 0.18},${y - r * 0.18} ${x + r},${y} Q${x + r * 0.18},${y + r * 0.18} ${x},${y + r} Q${x - r * 0.18},${y + r * 0.18} ${x - r},${y} Q${x - r * 0.18},${y - r * 0.18} ${x},${y - r}Z" fill="${fill}" opacity="${o}"/>`
}
const star5 = (x, y, r, fill = C.gold) => {
  let d = ''
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 ? r * 0.45 : r
    d += `${i ? 'L' : 'M'}${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`
  }
  return `<path d="${d}Z" fill="${fill}" ${Sw(3.5)}/>`
}
// deterministic random
let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

// ---------------------------------------------------------------- characters
function catEyes(kind) {
  const e = (x) => {
    switch (kind) {
      case 'heart':
        return heartInk(x, -10, 44)
      case 'closed':
        return `<path d="M${x - 14},${-8} Q${x},${-24} ${x + 14},${-8}" fill="none" ${Sw(6)}/>`
      case 'dizzy':
        return `<path d="M${x},${-12} m-3,0 a3,3 0 1,1 6,0 a7,7 0 1,1 -13,1 a11,11 0 1,1 21,-2" fill="none" ${Sw(4.5)}/>`
      case 'wide':
        return `<ellipse cx="${x}" cy="-12" rx="19" ry="24" fill="#fff" ${S}/><circle cx="${x}" cy="-10" r="5" fill="${C.ink}"/>`
      default:
        return `<ellipse cx="${x}" cy="-12" rx="16" ry="20" fill="#fff" ${S}/><circle cx="${x + 4}" cy="-9" r="9" fill="${C.ink}"/><circle cx="${x + 7}" cy="-13" r="3" fill="#fff"/>`
    }
  }
  return e(-28) + e(28)
}
function catMouth(kind) {
  switch (kind) {
    case 'open':
      return `<path d="M-15,24 Q0,52 15,24 Z" fill="#a8324a" ${Sw(4)}/><path d="M-8,34 Q0,46 8,34 Q0,30 -8,34Z" fill="${C.pink}"/>`
    case 'tongue':
      return `<path d="M-16,24 Q0,34 16,24" fill="none" ${Sw(4)}/><path d="M-6,27 Q-8,52 4,50 Q12,48 8,27Z" fill="${C.pink}" ${Sw(3.5)}/>`
    case 'wobbly':
      return `<path d="M-18,28 L-11,22 L-4,29 L3,22 L10,29 L17,22" fill="none" ${Sw(4)}/>`
    case 'o':
      return `<ellipse cx="0" cy="30" rx="7" ry="9" fill="#a8324a" ${Sw(4)}/>`
    default:
      return `<path d="M-18,22 Q-9,32 0,22 Q9,32 18,22" fill="none" ${Sw(4)}/>`
  }
}
function catArms(kind) {
  const arm = (d, px, py) =>
    `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="34" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${C.cat}" stroke-width="24" stroke-linecap="round"/><circle cx="${px}" cy="${py}" r="16" fill="${C.cream}" ${S}/>`
  switch (kind) {
    case 'up':
      return arm('M-58,-140 Q-100,-180 -96,-228', -96, -228) + arm('M58,-140 Q100,-180 96,-228', 96, -228)
    case 'forward':
      return arm('M-45,-138 Q20,-120 70,-128', 70, -128) + arm('M55,-140 Q95,-130 96,-118', 96, -118)
    case 'shiver':
      return arm('M-50,-138 Q10,-100 30,-112', 30, -112) + arm('M50,-138 Q-5,-96 -28,-110', -28, -110)
    case 'wave':
      return arm('M-58,-130 Q-88,-92 -76,-62', -76, -62) + arm('M58,-140 Q104,-170 112,-214', 112, -214)
    default:
      return arm('M-58,-130 Q-88,-92 -76,-62', -76, -62) + arm('M58,-130 Q88,-92 76,-62', 76, -62)
  }
}
/** Mishti the cat. Origin at the feet, ~330px tall at s=1. */
function cat({ x, y, s = 1, flip = false, tilt = 0, eyes = 'open', mouth = 'smile', arms = 'down', sit = false, behind = '' }) {
  const legs = sit
    ? `<ellipse cx="-50" cy="-14" rx="34" ry="18" fill="${C.cream}" ${S}/><ellipse cx="50" cy="-14" rx="34" ry="18" fill="${C.cream}" ${S}/>`
    : `<ellipse cx="-34" cy="-12" rx="30" ry="16" fill="${C.cream}" ${S}/><ellipse cx="34" cy="-12" rx="30" ry="16" fill="${C.cream}" ${S}/>`
  return `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${flip ? -s : s} ${s})">
  ${behind}
  <path d="M-55,-62 C-160,-62 -170,-196 -112,-214" fill="none" stroke="${C.ink}" stroke-width="34" stroke-linecap="round"/>
  <path d="M-55,-62 C-160,-62 -170,-196 -112,-214" fill="none" stroke="${C.cat}" stroke-width="24" stroke-linecap="round"/>
  <path d="M-150,-150 l20,-4 M-158,-118 l22,0 M-130,-196 l14,10" stroke="${C.catDark}" stroke-width="8" stroke-linecap="round"/>
  <circle cx="-112" cy="-214" r="13" fill="${C.catDark}" ${Sw(4)}/>
  ${legs}
  <ellipse cx="0" cy="-92" rx="76" ry="86" fill="${C.cat}" ${S}/>
  <ellipse cx="0" cy="-82" rx="48" ry="60" fill="${C.cream}"/>
  <path d="M-70,-110 q14,4 20,-2 M-74,-80 q14,4 20,-2 M70,-110 q-14,4 -20,-2 M74,-80 q-14,4 -20,-2" stroke="${C.catDark}" stroke-width="7" fill="none" stroke-linecap="round"/>
  ${catArms(arms)}
  <g transform="translate(0 -212)">
    <path d="M-66,-22 L-58,-98 L-10,-62 Z" fill="${C.cat}" ${S}/><path d="M-54,-34 L-50,-80 L-24,-60 Z" fill="${C.pinkSoft}"/>
    <path d="M66,-22 L58,-98 L10,-62 Z" fill="${C.cat}" ${S}/><path d="M54,-34 L50,-80 L24,-60 Z" fill="${C.pinkSoft}"/>
    <ellipse cx="0" cy="0" rx="84" ry="72" fill="${C.cat}" ${S}/>
    <path d="M-20,-64 L-14,-42 M0,-70 L0,-44 M20,-64 L14,-42 M-84,-4 L-64,0 M-82,14 L-64,12 M84,-4 L64,0 M82,14 L64,12" stroke="${C.catDark}" stroke-width="7" stroke-linecap="round"/>
    <ellipse cx="0" cy="22" rx="44" ry="30" fill="${C.cream}"/>
    <ellipse cx="-54" cy="16" rx="13" ry="8" fill="${C.pink}" opacity="0.55"/><ellipse cx="54" cy="16" rx="13" ry="8" fill="${C.pink}" opacity="0.55"/>
    ${catEyes(eyes)}
    <path d="M-10,8 L10,8 L0,18 Z" fill="${C.pink}" ${Sw(3.5)}/>
    ${catMouth(mouth)}
    <path d="M-40,18 L-100,8 M-40,26 L-100,30 M40,18 L100,8 M40,26 L100,30" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/>
  </g>
</g>`
}

function mouseEyes(kind) {
  const e = (x) => {
    switch (kind) {
      case 'heart':
        return heartInk(x, -4, 28)
      case 'closed':
        return `<path d="M${x - 9},-2 Q${x},-12 ${x + 9},-2" fill="none" ${Sw(4.5)}/><path d="M${x + (x > 0 ? 9 : -9)},-3 l${x > 0 ? 6 : -6},-5" ${Sw(3)}/>`
      case 'smug':
        return `<path d="M${x - 9},-6 Q${x},2 ${x + 9},-6" fill="none" ${Sw(4.5)}/>`
      case 'wide':
        return `<ellipse cx="${x}" cy="-5" rx="11" ry="14" fill="#fff" ${Sw(4)}/><circle cx="${x}" cy="-3" r="4" fill="${C.ink}"/>`
      default:
        return `<ellipse cx="${x}" cy="-4" rx="9" ry="12" fill="${C.ink}"/><circle cx="${x + 3}" cy="-8" r="3.5" fill="#fff"/><path d="M${x + (x > 0 ? 8 : -8)},-12 l${x > 0 ? 6 : -6},-5" ${Sw(3)}/>`
    }
  }
  return e(-16) + e(16)
}
function mouseArms(kind) {
  const arm = (d, px, py) =>
    `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="17" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${C.mouse}" stroke-width="10" stroke-linecap="round"/><circle cx="${px}" cy="${py}" r="7.5" fill="${C.pinkSoft}" ${Sw(3.5)}/>`
  switch (kind) {
    case 'up':
      return arm('M-26,-70 Q-50,-96 -44,-122', -44, -122) + arm('M26,-70 Q50,-96 44,-122', 44, -122)
    case 'forward':
      return arm('M-22,-66 Q10,-52 36,-60', 36, -60) + arm('M24,-68 Q46,-64 46,-54', 46, -54)
    case 'hips':
      return arm('M-26,-66 Q-50,-56 -30,-40', -30, -40) + arm('M26,-66 Q50,-56 30,-40', 30, -40)
    case 'swing':
      return arm('M22,-70 Q56,-100 76,-140', 76, -140) + arm('M-24,-68 Q10,-96 48,-120', 48, -120)
    default:
      return arm('M-28,-62 Q-42,-42 -36,-28', -36, -28) + arm('M28,-62 Q42,-42 36,-28', 36, -28)
  }
}
/** Pori the mouse. Origin at the feet, ~170px tall at s=1. */
function mouse({ x, y, s = 1, flip = false, tilt = 0, eyes = 'open', mouth = 'smile', arms = 'down', front = '' }) {
  const m =
    mouth === 'open'
      ? `<path d="M-9,18 Q0,34 9,18Z" fill="#a8324a" ${Sw(3.5)}/>`
      : mouth === 'pout'
        ? `<path d="M-6,24 Q0,18 6,24" fill="none" ${Sw(3.5)}/>`
        : `<path d="M-9,19 Q0,28 9,19" fill="none" ${Sw(3.5)}/>`
  const petals = [0, 72, 144, 216, 288]
    .map((a) => {
      const r = (a * Math.PI) / 180
      return `<circle cx="${(54 + Math.cos(r) * 10).toFixed(1)}" cy="${(-62 + Math.sin(r) * 10).toFixed(1)}" r="9" fill="${C.pink}" ${Sw(3)}/>`
    })
    .join('')
  return `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${flip ? -s : s} ${s})">
  <path d="M-26,-24 C-96,-18 -104,-94 -62,-98 C-36,-100 -40,-72 -56,-66" fill="none" stroke="${C.ink}" stroke-width="10" stroke-linecap="round"/>
  <path d="M-26,-24 C-96,-18 -104,-94 -62,-98 C-36,-100 -40,-72 -56,-66" fill="none" stroke="${C.pinkSoft}" stroke-width="5" stroke-linecap="round"/>
  <ellipse cx="-17" cy="-7" rx="17" ry="9" fill="${C.pinkSoft}" ${Sw(4)}/><ellipse cx="17" cy="-7" rx="17" ry="9" fill="${C.pinkSoft}" ${Sw(4)}/>
  <ellipse cx="0" cy="-48" rx="35" ry="43" fill="${C.mouse}" ${S}/>
  <ellipse cx="0" cy="-42" rx="22" ry="28" fill="${C.mouseBelly}"/>
  ${mouseArms(arms)}
  <g transform="translate(0 -112)">
    <circle cx="-40" cy="-38" r="31" fill="${C.mouse}" ${S}/><circle cx="-40" cy="-38" r="19" fill="${C.pinkSoft}"/>
    <circle cx="40" cy="-38" r="31" fill="${C.mouse}" ${S}/><circle cx="40" cy="-38" r="19" fill="${C.pinkSoft}"/>
    ${petals}<circle cx="54" cy="-62" r="6" fill="${C.gold}" ${Sw(3)}/>
    <ellipse cx="0" cy="0" rx="46" ry="41" fill="${C.mouse}" ${S}/>
    <ellipse cx="-28" cy="12" rx="9" ry="5.5" fill="${C.pink}" opacity="0.6"/><ellipse cx="28" cy="12" rx="9" ry="5.5" fill="${C.pink}" opacity="0.6"/>
    ${mouseEyes(eyes)}
    <circle cx="0" cy="10" r="6.5" fill="${C.pink}" ${Sw(3)}/>
    ${m}
    <path d="M-14,12 L-50,6 M-14,16 L-50,20 M14,12 L50,6 M14,16 L50,20" stroke="${C.ink}" stroke-width="2.2" stroke-linecap="round"/>
  </g>
  ${front}
</g>`
}

// ---------------------------------------------------------------- scene frame
const svg = (defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>${defs}
<radialGradient id="vig" cx="50%" cy="50%" r="75%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#1a0b24" stop-opacity="0.45"/></radialGradient>
</defs>
${body}
<rect width="${W}" height="${H}" fill="url(#vig)"/>
</svg>`
const floatHearts = (n, x0, x1, y0, y1, smin, smax, colors = [C.red, C.pink, '#ff9ec4']) => {
  let s = ''
  for (let i = 0; i < n; i++) {
    const x = x0 + rnd() * (x1 - x0)
    const y = y0 + rnd() * (y1 - y0)
    const sc = smin + rnd() * (smax - smin)
    s += `<g transform="rotate(${(rnd() * 40 - 20).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})">${heartInk(x.toFixed(0), y.toFixed(0), sc.toFixed(0), colors[i % colors.length])}</g>`
  }
  return s
}
const stars = (n, y1, o = 0.9) => {
  let s = ''
  for (let i = 0; i < n; i++) s += sparkle((rnd() * W).toFixed(0), (rnd() * y1).toFixed(0), 3 + rnd() * 7, '#fff', (o * (0.4 + rnd() * 0.6)).toFixed(2))
  return s
}

// ---------------------------------------------------------------- scenes
const scenes = []

// 1. The chase — he's been chasing her heart all along
seed = 11
scenes.push({
  id: 'c01',
  svg: svg(
    `<linearGradient id="sky1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7b5ea7"/><stop offset="0.45" stop-color="#ff8fa3"/><stop offset="0.8" stop-color="#ffc48a"/></linearGradient>`,
    `<rect width="${W}" height="${H}" fill="url(#sky1)"/>
    <circle cx="1240" cy="520" r="130" fill="#ffe3a3" opacity="0.9"/>
    ${stars(30, 260, 0.6)}
    <path d="M0,640 Q300,560 640,620 T1280,600 T1600,620 V900 H0Z" fill="#c9738f"/>
    <path d="M0,720 Q400,660 820,710 T1600,700 V900 H0Z" fill="#8fbf7a"/>
    <path d="M0,790 Q500,760 1000,790 T1600,780 V900 H0Z" fill="#6fa862"/>
    ${[...Array(18)].map((_, i) => { const x = 40 + i * 90 + rnd() * 30; const y = 800 + rnd() * 70; return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="7" fill="${i % 2 ? '#fff' : C.pinkSoft}" ${Sw(2.5)}/>` }).join('')}
    <path d="M150,640 l120,0 M110,690 l150,0 M170,740 l90,0" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity="0.75"/>
    <circle cx="270" cy="815" r="30" fill="#fff" opacity="0.7"/><circle cx="225" cy="830" r="22" fill="#fff" opacity="0.55"/><circle cx="185" cy="842" r="14" fill="#fff" opacity="0.4"/>
    ${cat({ x: 520, y: 840, s: 1.18, tilt: 12, eyes: 'heart', mouth: 'tongue', arms: 'forward' })}
    ${mouse({ x: 1080, y: 830, s: 1.45, tilt: -6, flip: true, eyes: 'closed', mouth: 'open', arms: 'swing' })}
    ${heartInk(988, 640, 70)}
    ${sparkle(940, 600, 16)}${sparkle(1040, 610, 11)}
    ${floatHearts(7, 640, 960, 380, 620, 22, 38)}`,
  ),
})

// 2. Cheese for two — the most romantic gift a mouse can give
seed = 23
scenes.push({
  id: 'c02',
  svg: svg(
    `<linearGradient id="wall2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd9c4"/><stop offset="1" stop-color="#ffb8a8"/></linearGradient>
     <linearGradient id="win2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b1b4a"/><stop offset="1" stop-color="#6a4c93"/></linearGradient>`,
    `<rect width="${W}" height="${H}" fill="url(#wall2)"/>
    ${[...Array(9)].map((_, i) => `<path d="M${i * 200},0 V640" stroke="#ffc6b3" stroke-width="40"/>`).join('')}
    <rect x="980" y="90" width="420" height="330" rx="18" fill="url(#win2)" ${Sw(10)}/>
    <path d="M1190,90 V420 M980,255 H1400" ${Sw(10)}/>
    <circle cx="1310" cy="170" r="40" fill="#fff6d6"/><circle cx="1326" cy="160" r="36" fill="#4a3474"/>
    ${sparkle(1050, 150, 9)}${sparkle(1120, 330, 7)}${sparkle(1250, 360, 8)}${sparkle(1350, 300, 6)}
    <path d="M960,100 Q930,260 970,430 L1000,430 Q990,260 1010,100Z" fill="#ff7aa2" ${S}/>
    <path d="M1420,100 Q1450,260 1410,430 L1380,430 Q1390,260 1370,100Z" fill="#ff7aa2" ${S}/>
    <rect x="0" y="640" width="${W}" height="260" fill="#b9784f"/>
    <path d="M0,640 H1600" ${Sw(6)}/>
    <rect x="620" y="560" width="760" height="40" rx="10" fill="#e9a273" ${S}/>
    <rect x="660" y="600" width="30" height="240" fill="#c7835a" ${S}/><rect x="1310" y="600" width="30" height="240" fill="#c7835a" ${S}/>
    <path d="M640,560 h720 v-12 h-720z" fill="#fff" opacity="0.5"/>
    ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<rect x="${640 + i * 90}" y="548" width="45" height="14" fill="#ff8fb1" opacity="0.8"/>`).join('')}
    <rect x="1180" y="470" width="40" height="80" rx="8" fill="#fff" ${S}/><path d="M1200,470 q-6,-24 0,-34 q8,14 0,34" fill="${C.gold}" ${Sw(3)}/>
    ${cat({ x: 470, y: 820, s: 1.32, eyes: 'heart', mouth: 'open', arms: 'up' })}
    ${mouse({ x: 940, y: 552, s: 1.15, flip: true, eyes: 'closed', arms: 'forward', front: `<g transform="translate(58 -70) rotate(-10)">${heartInk(0, 0, 120, C.gold)}<circle cx="-18" cy="-14" r="9" fill="#e9b949"/><circle cx="16" cy="-20" r="7" fill="#e9b949"/><circle cx="4" cy="12" r="10" fill="#e9b949"/></g>` })}
    ${floatHearts(8, 300, 760, 120, 330, 24, 44)}
    ${sparkle(820, 420, 18, '#fff')}${sparkle(1000, 380, 12, '#fff')}`,
  ),
})

// 3. Bonk — falling for her, one pillow at a time
seed = 37
const orbit = (cx, cy) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="120" ry="34" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="10 12" opacity="0.7"/>` +
  star5(cx - 110, cy + 6, 22) + star5(cx + 60, cy + 30, 18) + heartInk(cx + 108, cy - 6, 34) + star5(cx - 20, cy - 32, 16) + heartInk(cx - 70, cy + 32, 26, C.pink)
scenes.push({
  id: 'c03',
  svg: svg(
    `<linearGradient id="sky3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f1640"/><stop offset="0.6" stop-color="#4b2f7a"/><stop offset="1" stop-color="#8a5aa8"/></linearGradient>`,
    `<rect width="${W}" height="${H}" fill="url(#sky3)"/>
    ${stars(70, 520)}
    <circle cx="1350" cy="150" r="70" fill="#fff4d0" opacity="0.95"/>
    <path d="M0,700 Q400,650 800,690 T1600,680 V900 H0Z" fill="#3e6b5a"/>
    <path d="M0,770 Q500,740 1000,770 T1600,760 V900 H0Z" fill="#2f5546"/>
    ${[...Array(14)].map((_, i) => { const x = 60 + i * 115 + rnd() * 40; const y = 720 + rnd() * 120; return `<path d="M${x.toFixed(0)},${y.toFixed(0)} l0,-36" stroke="#7fbf8f" stroke-width="5"/>${heart(x.toFixed(0), (y - 46).toFixed(0), 26, i % 2 ? '#c59af0' : C.pink)}` }).join('')}
    ${[...Array(10)].map(() => { const x = 300 + rnd() * 1100; const y = 200 + rnd() * 400; return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="4" fill="#fff6a8" opacity="0.9"/><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="12" fill="#fff6a8" opacity="0.2"/>` }).join('')}
    ${cat({ x: 560, y: 840, s: 1.25, tilt: -9, eyes: 'dizzy', mouth: 'wobbly', arms: 'wave' })}
    ${orbit(520, 360)}
    <rect x="890" y="700" width="170" height="130" rx="14" fill="#a7705a" ${S}/><path d="M905,830 v40 M1045,830 v40" ${Sw(12)}/>
    ${mouse({ x: 975, y: 702, s: 1.25, flip: true, eyes: 'smug', arms: 'swing', front: `<g transform="translate(112 -196) rotate(-48)"><rect x="-60" y="-40" width="120" height="80" rx="36" fill="#fff" ${S}/><path d="M-30,-10 q30,-20 60,0" stroke="${C.pinkSoft}" stroke-width="8" fill="none"/>${heart(0, 14, 34, C.pink)}</g>` })}
    ${[...Array(9)].map(() => { const x = 640 + rnd() * 380; const y = 260 + rnd() * 260; const r = rnd() * 180; return `<path d="M${x.toFixed(0)},${y.toFixed(0)} q10,-16 22,0 q-10,10 -22,0" fill="#fff" ${Sw(2.5)} transform="rotate(${r.toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})"/>` }).join('')}
    <path d="M720,300 l-40,-30 M760,280 l-16,-46 M690,350 l-50,-6" stroke="#fff" stroke-width="7" stroke-linecap="round"/>`,
  ),
})

// 4. Blanket burrito — she always wins the blanket
seed = 41
scenes.push({
  id: 'c04',
  svg: svg(
    `<linearGradient id="room4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b2a63"/><stop offset="1" stop-color="#5d3f86"/></linearGradient>
     <radialGradient id="lamp4" cx="22%" cy="40%" r="40%"><stop offset="0" stop-color="#ffd79a" stop-opacity="0.55"/><stop offset="1" stop-color="#ffd79a" stop-opacity="0"/></radialGradient>`,
    `<rect width="${W}" height="${H}" fill="url(#room4)"/>
    <rect width="${W}" height="${H}" fill="url(#lamp4)"/>
    <rect x="1090" y="80" width="360" height="300" rx="150" fill="#1b1236" ${Sw(10)}/>
    ${sparkle(1160, 180, 8)}${sparkle(1250, 130, 6)}${sparkle(1380, 230, 9)}${sparkle(1200, 300, 5)}
    <path d="M1330,150 a52,52 0 1,0 40,86 a42,42 0 1,1 -40,-86Z" fill="#fff4d0"/>
    <rect x="240" y="340" width="40" height="240" fill="#c99a6b" ${S}/><path d="M190,340 L330,340 L300,250 L220,250Z" fill="#ffcf7a" ${S}/>
    <rect x="0" y="720" width="${W}" height="180" fill="#2a1d47"/>
    <rect x="420" y="330" width="40" height="420" rx="14" fill="#8e5d9f" ${S}/>
    <rect x="460" y="520" width="860" height="200" rx="30" fill="#f6eefc" ${S}/>
    <rect x="460" y="600" width="860" height="130" rx="20" fill="#b07ac9" ${S}/>
    <rect x="1320" y="430" width="40" height="320" rx="14" fill="#8e5d9f" ${S}/>
    <ellipse cx="560" cy="510" rx="90" ry="44" fill="#fff" ${S}/>
    ${mouse({ x: 712, y: 512, s: 1.05, tilt: -90, eyes: 'closed' })}
    <g transform="translate(880 520)">
      <rect x="-250" y="-84" width="430" height="150" rx="75" fill="#ff8fb1" ${S}/>
      <path d="M-170,-84 q-14,75 0,150 M-80,-84 q-14,75 0,150 M10,-84 q-14,75 0,150 M100,-84 q-14,75 0,150" fill="none" stroke="#e86a95" stroke-width="7"/>
      ${heart(-125, -6, 30, '#fff')}${heart(55, -6, 30, '#fff')}
    </g>
    <g font-family="sans-serif">${[0, 1, 2].map((i) => `<path d="M${560 + i * 40},${330 - i * 50} h22 l-22,24 h22" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="${0.9 - i * 0.2}"/>`).join('')}</g>
    ${cat({ x: 1170, y: 860, s: 1.1, eyes: 'wide', mouth: 'wobbly', arms: 'shiver' })}
    <path d="M1150,712 l46,10 l-30,34 z" fill="#ff8fb1" ${S}/>
    <path d="M1000,640 l-22,-8 M1000,680 l-26,6 M1340,640 l22,-8 M1340,680 l26,6 M990,560 l-18,-16 M1350,560 l18,-16" stroke="#9fd6ff" stroke-width="6" stroke-linecap="round"/>
    ${[...Array(12)].map(() => sparkle((980 + rnd() * 380).toFixed(0), (420 + rnd() * 140).toFixed(0), 5 + rnd() * 6, '#cfeaff', 0.9)).join('')}`,
  ),
})

// 5. Ice-cream thief — he never asks before taking a bite
seed = 53
scenes.push({
  id: 'c05',
  svg: svg(
    `<linearGradient id="sky5" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd3ff"/><stop offset="1" stop-color="#ffe0f0"/></linearGradient>`,
    `<rect width="${W}" height="${H}" fill="url(#sky5)"/>
    <circle cx="210" cy="150" r="80" fill="#fff3a6"/><circle cx="210" cy="150" r="110" fill="#fff3a6" opacity="0.35"/>
    ${[[480, 140], [1100, 110], [1380, 220]].map(([x, y]) => `<g fill="#fff" opacity="0.95"><ellipse cx="${x}" cy="${y}" rx="80" ry="34"/><ellipse cx="${x + 50}" cy="${y - 20}" rx="50" ry="34"/><ellipse cx="${x - 50}" cy="${y - 10}" rx="44" ry="28"/></g>`).join('')}
    <path d="M0,600 Q400,540 800,590 T1600,570 V900 H0Z" fill="#9fdc8c"/>
    <path d="M0,700 Q500,660 1000,700 T1600,690 V900 H0Z" fill="#7cc46c"/>
    ${[160, 1400].map((x) => `<rect x="${x - 18}" y="380" width="36" height="260" fill="#9a6b4f" ${S}/><circle cx="${x}" cy="350" r="120" fill="#6fbf73" ${S}/><circle cx="${x - 60}" cy="400" r="70" fill="#5fae66" ${S}/><circle cx="${x + 64}" cy="396" r="70" fill="#5fae66" ${S}/>${heart(x - 30, 320, 26, C.pink)}${heart(x + 40, 370, 22, C.red)}`).join('')}
    <rect x="560" y="740" width="520" height="30" rx="10" fill="#d99a6c" ${S}/><path d="M600,770 v70 M1040,770 v70" ${Sw(14)}/>
    ${cat({ x: 745, y: 850, s: 1.25, tilt: 26, eyes: 'closed', mouth: 'tongue', arms: 'down' })}
    ${mouse({ x: 1005, y: 740, s: 1.25, flip: true, eyes: 'wide', mouth: 'pout', arms: 'up', front: `<g transform="translate(70 -118) rotate(-14)"><path d="M-22,0 L0,70 L22,0Z" fill="#f2b56b" ${Sw(4)}/><path d="M-16,8 l26,26 M-4,4 l20,22 M-20,24 l22,-20" stroke="#d48f45" stroke-width="3"/><circle cx="0" cy="-14" r="30" fill="#ffb3cf" ${S}/><circle cx="-8" cy="-40" r="22" fill="#c6a8ff" ${S}/><path d="M-26,-6 q8,10 16,0 q8,12 16,0 q8,10 16,0" fill="none" stroke="#ff8fb1" stroke-width="4"/>${heart(14, -58, 16, C.red)}</g>` })}
    <path d="M1010,560 l26,-22 M1020,600 l34,-6 M990,530 l10,-32" stroke="${C.ink}" stroke-width="6" stroke-linecap="round"/>
    ${floatHearts(5, 640, 840, 330, 430, 20, 32)}`,
  ),
})

// 6. Truce on the moon — every chase ends with a milkshake for two
seed = 67
scenes.push({
  id: 'c06',
  svg: svg(
    `<radialGradient id="sky6" cx="50%" cy="35%" r="80%"><stop offset="0" stop-color="#6b3fa0"/><stop offset="0.6" stop-color="#2e1a55"/><stop offset="1" stop-color="#140b2b"/></radialGradient>
     <radialGradient id="glow6" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffd1e8" stop-opacity="0.55"/><stop offset="1" stop-color="#ffd1e8" stop-opacity="0"/></radialGradient>`,
    `<rect width="${W}" height="${H}" fill="url(#sky6)"/>
    ${stars(120, H)}
    <path d="M120,700 C500,560 1100,820 1500,620" fill="none" stroke="#ffcfe6" stroke-width="80" opacity="0.08"/>
    <circle cx="300" cy="200" r="34" fill="#ffb37a" ${S}/><ellipse cx="300" cy="200" rx="60" ry="14" fill="none" stroke="#ffe0b0" stroke-width="6" transform="rotate(-18 300 200)"/>
    <circle cx="1360" cy="160" r="22" fill="#9fd6ff" ${S}/>
    <ellipse cx="800" cy="520" rx="520" ry="330" fill="url(#glow6)"/>
    <path d="M430,560 C430,820 1170,820 1170,560 C1080,700 520,700 430,560Z" fill="#fff1b8" ${Sw(7)}/>
    <circle cx="640" cy="700" r="20" fill="#f2d98a"/><circle cx="930" cy="720" r="26" fill="#f2d98a"/><circle cx="800" cy="745" r="14" fill="#f2d98a"/>
    ${cat({ x: 650, y: 690, s: 1.05, sit: true, eyes: 'heart', arms: 'forward' })}
    ${mouse({ x: 960, y: 690, s: 1.2, flip: true, eyes: 'heart', arms: 'forward' })}
    <g transform="translate(806 610)">
      <path d="M-46,-110 L-34,40 Q0,52 34,40 L46,-110Z" fill="#ffffff" opacity="0.85" ${S}/>
      <path d="M-42,-70 L-35,36 Q0,48 35,36 L42,-70Z" fill="#ffa6c9"/>
      <path d="M-52,-110 Q-30,-150 0,-128 Q30,-156 52,-110Z" fill="#fff" ${S}/>
      <circle cx="0" cy="-150" r="16" fill="${C.red}" ${Sw(4)}/>
      <path d="M-14,-120 L-120,-210" stroke="${C.ink}" stroke-width="14" stroke-linecap="round"/><path d="M-14,-120 L-120,-210" stroke="#7fd3ff" stroke-width="7" stroke-linecap="round"/>
      <path d="M14,-120 L100,-206" stroke="${C.ink}" stroke-width="14" stroke-linecap="round"/><path d="M14,-120 L100,-206" stroke="#ff9ec4" stroke-width="7" stroke-linecap="round"/>
    </g>
    ${heartInk(806, 210, 170)}
    ${sparkle(700, 150, 18)}${sparkle(930, 140, 14)}${sparkle(880, 300, 10)}
    ${floatHearts(9, 420, 1180, 120, 380, 20, 36)}`,
  ),
})

// ---------------------------------------------------------------- render
const writeSvg = process.argv.includes('--svg')
for (const sc of scenes) {
  if (writeSvg) writeFileSync(`${OUT}/${sc.id}.svg`, sc.svg)
  const buf = Buffer.from(sc.svg)
  const big = await sharp(buf, { density: (72 * 2048) / W }).png().toBuffer()
  await sharp(big).webp({ quality: 88 }).toFile(`${OUT}/${sc.id}-2048.webp`)
  await sharp(big).resize({ width: 1280 }).webp({ quality: 86 }).toFile(`${OUT}/${sc.id}-1280.webp`)
  await sharp(big).resize({ width: 1280 }).avif({ quality: 62 }).toFile(`${OUT}/${sc.id}-1280.avif`)
  await sharp(big).resize({ width: 768 }).webp({ quality: 84 }).toFile(`${OUT}/frame/${sc.id}.webp`)
  console.log(`rendered ${sc.id}`)
}
