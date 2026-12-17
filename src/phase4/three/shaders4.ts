import { outputGLSL } from '../../shaders/common'

/**
 * Phase 4 shaders (WebGL1-compatible). Each effect is one draw call whose motion is computed on
 * the GPU from a few uniforms; the CPU only writes a handful of numbers per frame.
 */

const softPoint = /* glsl */ `
  float d = length(gl_PointCoord - 0.5);
  float glow = smoothstep(0.5, 0.0, d);
  float core = smoothstep(0.16, 0.0, d);
`

// ------------------------------------------------------------------ sunrise glow over the horizon
/** Drawn additively over the baked sky: a horizon band of gold, rose and lavender, and soft rays. */
export const sunriseVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }
`
export const sunriseFragment = /* glsl */ `
  uniform vec3 uSun;
  uniform float uDawn;
  uniform float uTime;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec2 flat2 = normalize(d.xz + 1e-5);
    vec2 sun2 = normalize(uSun.xz);
    float toward = max(dot(flat2, sun2), 0.0);
    float band = exp(-abs(h - 0.03) * 6.0);
    vec3 gold = vec3(1.0, 0.7, 0.36);
    vec3 rose = vec3(1.0, 0.45, 0.6);
    vec3 lav = vec3(0.58, 0.46, 1.0);
    vec3 col = mix(lav * 0.4, rose, pow(toward, 1.4)) * band * 0.26;
    col += gold * pow(toward, 6.0) * exp(-abs(h - 0.04) * 14.0) * 0.55;
    // the upper sky turns a soft lavender-pink
    col += mix(lav, rose, 0.35) * 0.035 * smoothstep(-0.1, 0.6, h);
    // gentle rays fanning out from the sun
    float c = max(dot(d, uSun), 0.0);
    vec2 rel = vec2(dot(d, normalize(cross(uSun, vec3(0.0, 1.0, 0.0)))), h - uSun.y);
    float ang = atan(rel.y, rel.x);
    float rays = pow(c, 5.0) * (0.55 + 0.45 * sin(ang * 22.0 + uTime * 0.04)) * smoothstep(-0.04, 0.12, h);
    col += vec3(1.0, 0.82, 0.62) * rays * 0.1;
    // below the horizon the light falls on a sea of mist
    col *= mix(0.55, 1.0, smoothstep(-0.25, 0.0, h));
    gl_FragColor = vec4(col * uDawn, 1.0);
  }
`

// ------------------------------------------------------------------ the glass heart
/**
 * Glass made of light: transparent in the middle, a glowing iridescent rim (Fresnel), a warm inner
 * gradient, a moving specular streak and a heartbeat pulse. Rendered back faces first, then front.
 */
export const glassVertex = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vView;
  varying vec3 vLocal;
  void main() {
    vLocal = position;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vView = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`
export const glassFragment = /* glsl */ `
  uniform float uAlpha;
  uniform float uTime;
  uniform float uBeat;
  uniform float uBack;
  uniform vec3 uLight;
  varying vec3 vNormalW;
  varying vec3 vView;
  varying vec3 vLocal;
  void main() {
    vec3 n = normalize(vNormalW);
    vec3 v = normalize(vView);
    float ndv = abs(dot(n, v));
    float fres = pow(1.0 - ndv, 2.4);
    // thin-film colours drifting over the surface
    vec3 irid = 0.5 + 0.5 * cos(6.2831 * (fres * 0.9 + vLocal.y * 0.6 + uTime * 0.035 + vec3(0.0, 0.33, 0.67)));
    vec3 rose = vec3(1.0, 0.42, 0.66);
    vec3 gold = vec3(1.0, 0.78, 0.46);
    vec3 lav = vec3(0.7, 0.56, 1.0);
    float k = clamp(vLocal.y * 1.4 + 0.5, 0.0, 1.0);
    vec3 inner = mix(rose, lav, k);
    vec3 col = inner * (0.16 + 0.3 * uBeat) + mix(gold, irid, 0.5) * fres * 1.1;
    // a slow specular streak sliding across the glass
    vec3 r = reflect(-v, n);
    float spec = pow(max(dot(r, normalize(uLight)), 0.0), 42.0);
    float streak = smoothstep(0.08, 0.0, abs(dot(vLocal, normalize(vec3(1.0, 0.7, 0.0))) - mod(uTime * 0.08, 1.6) + 0.8));
    col += vec3(1.0, 0.95, 0.9) * (spec * 1.4 + streak * 0.18 * (0.3 + fres));
    // premultiplied: the body tints what is behind it rose (glass), the rim and highlights glow
    float a = (0.16 + fres * 0.7 + spec * 0.5) * uAlpha * (uBack > 0.5 ? 0.5 : 1.0);
    gl_FragColor = vec4(col * a * 1.15, a * 0.85);
  }
`

/** A soft round glow (billboard): the heart's inner light, the sun on the water, etc. */
export const glowVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
export const glowFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAlpha;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float a = (exp(-d * d * 5.0) * 0.8 + exp(-d * d * 28.0) * 0.6) * uAlpha * smoothstep(1.0, 0.7, d);
    gl_FragColor = vec4(uColor * a, a);
  }
`

// ------------------------------------------------------------------ photographs as tiny glowing memories
export const photoVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
export const photoFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uAlpha;
  uniform float uAspect;
  uniform float uHasMap;
  uniform float uTime;
  varying vec2 vUv;
  float roundBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main() {
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
    float dist = roundBox(p, vec2(uAspect, 1.0) * 0.5 - 0.035, 0.07);
    float inside = 1.0 - smoothstep(-0.004, 0.004, dist);
    // a warm glowing edge around each memory
    float rim = exp(-abs(dist) * 60.0) * 0.9 + exp(-max(dist, 0.0) * 14.0) * 0.35;
    vec3 photo = mix(vec3(0.55, 0.42, 0.75), texture2D(uMap, vUv).rgb, uHasMap);
    // the faintest sheen passing over the glass of the frame
    float sheen = smoothstep(0.06, 0.0, abs(vUv.x + vUv.y * 0.6 - mod(uTime * 0.12, 2.4) + 0.4)) * 0.12;
    vec3 col = photo * 0.94 * inside + vec3(1.0, 0.82, 0.9) * (rim * (1.0 - inside * 0.85) + sheen * inside);
    float a = max(inside, rim * 0.9) * uAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(col, a);
    ${outputGLSL}
  }
`

// ------------------------------------------------------------------ the wish stars on the tree
/** Twinkling stars hanging from the branches; the wish stars are bigger four-pointed sparkles. */
export const treeStarVertex = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aSeed;
  attribute float aIndex;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uPicked;
  uniform float uAlpha;
  varying vec3 vColor;
  varying float vTw;
  varying float vWish;
  void main() {
    vec3 p = position;
    p.y += sin(uTime * 0.9 + aSeed * 40.0) * 0.06;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vWish = step(0.0, aIndex);
    float hidden = 1.0 - step(0.5, 1.0 - abs(aIndex - uPicked)) * step(0.0, uPicked);
    float pulse = vWish * (0.75 + 0.25 * sin(uTime * 2.2 + aSeed * 30.0));
    vTw = (0.55 + 0.45 * sin(uTime * (1.4 + aSeed * 2.4) + aSeed * 50.0)) * (1.0 - vWish) + pulse;
    vColor = aColor;
    gl_PointSize = aSize * uPixelRatio * (90.0 / max(0.5, -mv.z)) * hidden * uAlpha;
  }
`
export const treeStarFragment = /* glsl */ `
  uniform float uAlpha;
  varying vec3 vColor;
  varying float vTw;
  varying float vWish;
  void main() {
    vec2 q = gl_PointCoord - 0.5;
    ${softPoint}
    float star = max(0.0, 1.0 - abs(q.x) * 16.0) * smoothstep(0.5, 0.0, abs(q.y)) + max(0.0, 1.0 - abs(q.y) * 16.0) * smoothstep(0.5, 0.0, abs(q.x));
    float a = (glow * 0.45 + core * 0.9 + star * 0.7 * vWish) * vTw * uAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColor * (0.9 + core * 1.2 + star * vWish), a);
  }
`

// ------------------------------------------------------------------ the flying wish star and its trail
export const flyerVertex = /* glsl */ `
  uniform float uPixelRatio;
  uniform float uSize;
  uniform float uTime;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = min(150.0, uSize * uPixelRatio * (90.0 / max(0.5, -mv.z))) * (0.9 + 0.1 * sin(uTime * 7.0));
  }
`
export const flyerFragment = /* glsl */ `
  uniform float uAlpha;
  uniform float uTime;
  void main() {
    vec2 q = gl_PointCoord - 0.5;
    float d = length(q);
    float a1 = atan(q.y, q.x) + uTime * 0.4;
    float rays = pow(abs(cos(a1 * 2.0)), 18.0) * smoothstep(0.5, 0.0, d) + pow(abs(cos(a1 * 2.0 + 0.785)), 30.0) * smoothstep(0.32, 0.0, d) * 0.6;
    float glow = exp(-d * d * 22.0);
    float core = exp(-d * d * 300.0);
    float a = (glow * 0.8 + core + rays * 0.9) * uAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vec3(1.0, 0.86, 0.55) * (glow + rays) + vec3(1.0) * core * 1.6, a);
  }
`

/** Trail particles: born where the star passed (aBorn = clock time), drift and fade away. */
export const trailVertex = /* glsl */ `
  attribute float aBorn;
  attribute float aSeed;
  attribute float aSize;
  uniform float uTime;
  uniform float uLife;
  uniform float uPixelRatio;
  varying float vLife;
  varying float vSeed;
  void main() {
    float age = uTime - aBorn;
    float life = clamp(1.0 - age / uLife, 0.0, 1.0);
    vec3 p = position + vec3(sin(aSeed * 40.0), -0.6 - aSeed, cos(aSeed * 23.0)) * age * aSize * 0.35;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vLife = life * step(0.0, age);
    vSeed = aSeed;
    gl_PointSize = aSize * uPixelRatio * (90.0 / max(0.5, -mv.z)) * (0.35 + 0.65 * life) * vLife;
  }
`
export const trailFragment = /* glsl */ `
  varying float vLife;
  varying float vSeed;
  void main() {
    ${softPoint}
    float a = (glow * 0.5 + core) * vLife * vLife;
    if (a < 0.004) discard;
    vec3 c = mix(vec3(1.0, 0.8, 0.42), vec3(1.0, 0.6, 0.78), step(0.72, vSeed));
    gl_FragColor = vec4(c * (0.9 + core * 1.3), a);
  }
`

// ------------------------------------------------------------------ the heart constellation
/** Dots and bright nodes along the heart: each appears as the star passes it (aOrder 0..1). */
export const constVertex = /* glsl */ `
  attribute float aOrder;
  attribute float aSize;
  attribute float aNode;
  uniform float uTrace;
  uniform float uGlow;
  uniform float uTime;
  uniform float uPixelRatio;
  varying float vA;
  varying float vNode;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float shown = step(aOrder, uTrace);
    float flash = exp(-max(uTrace - aOrder, 0.0) * 28.0) * shown;
    float tw = 0.7 + 0.3 * sin(uTime * (1.3 + aOrder * 3.0) + aOrder * 80.0);
    vA = shown * (mix(0.55, 1.0, aNode) * tw + flash * 1.2) * (0.75 + 0.35 * uGlow);
    vNode = aNode;
    gl_PointSize = aSize * uPixelRatio * (90.0 / max(0.5, -mv.z)) * shown * (1.0 + flash * 1.5 + uGlow * 0.25 * aNode);
  }
`
export const constFragment = /* glsl */ `
  uniform float uAlpha;
  varying float vA;
  varying float vNode;
  void main() {
    vec2 q = gl_PointCoord - 0.5;
    ${softPoint}
    float star = (max(0.0, 1.0 - abs(q.x) * 14.0) * smoothstep(0.5, 0.0, abs(q.y)) + max(0.0, 1.0 - abs(q.y) * 14.0) * smoothstep(0.5, 0.0, abs(q.x))) * vNode;
    float a = (glow * 0.5 + core + star * 0.6) * vA * uAlpha;
    if (a < 0.004) discard;
    vec3 c = mix(vec3(1.0, 0.78, 0.9), vec3(1.0, 0.88, 0.62), vNode);
    gl_FragColor = vec4(c * (0.9 + core * 1.2), a);
  }
`
