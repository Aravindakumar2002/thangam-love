import { noiseGLSL, outputGLSL, toLinearGLSL } from '../../shaders/common'

/**
 * Cheap sky: the Phase 1 nebula is baked ONCE into two cube maps (deep space and twilight), and
 * per frame we only blend them, grade the colour and add a sun / moon. Two texture reads per pixel
 * instead of ~80 noise hashes, which is the single biggest GPU saving on phones.
 */
export const bakedSkyVertex = /* glsl */ `
varying vec3 vDir;
void main(){
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`

export const bakedSkyFragment = /* glsl */ `
uniform samplerCube uDeep;
uniform samplerCube uTwilight;
uniform float uTint;
uniform float uIntensity;
uniform vec3 uMul;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunSize;
uniform float uSun;
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  vec3 col = mix(textureCube(uDeep, d).rgb, textureCube(uTwilight, d).rgb, uTint) * uMul;
  // sun / moon: a soft disc and a wide glow
  float c = max(dot(d, normalize(uSunDir)), 0.0);
  float r = 0.018 * uSunSize;
  float disc = smoothstep(cos(r * 1.25), cos(r), c);
  float glow = pow(c, 18.0 / uSunSize) * 0.35 + pow(c, 220.0 / uSunSize) * 0.6;
  col += uSunColor * (disc * 1.6 + glow) * uSun;
  gl_FragColor = vec4(col * uIntensity, 1.0);
  ${outputGLSL}
}
`

/** Glass memory frame: rounded photo, glowing iridescent rim, sheen; dissolves into light. */
export const frameVertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vView;
varying vec3 vNormalW;
void main(){
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vView = normalize(cameraPosition - world.xyz);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

/** Shared by the frame and its particle burst, so particles leave exactly where the frame melts. */
const dissolveNoise = /* glsl */ `
float dissolveN(vec2 p, float seed){ return vnoise(vec3(p * 1.7, seed)) * 0.75 + vnoise(vec3(p * 5.0, seed + 7.0)) * 0.25; }
`

export const frameFragment = /* glsl */ `
uniform sampler2D uMap;
uniform float uHasMap;
uniform vec2 uSize;
uniform float uBorder;
uniform float uRadius;
uniform float uTime;
uniform float uOpacity;
uniform float uFocus;
uniform float uSeed;
uniform float uDissolve;
varying vec2 vUv;
varying vec3 vView;
varying vec3 vNormalW;
${noiseGLSL}
${dissolveNoise}
${toLinearGLSL}
float sdRound(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main(){
  vec2 p = (vUv - 0.5) * uSize;
  float outer = sdRound(p, uSize * 0.5, uRadius);
  if (outer > 0.0) discard;
  // dissolve: regions melt away in noise order, leaving a glowing edge
  float n = dissolveN(p / uSize.x * 4.0, uSeed);
  float cut = uDissolve * 1.12 - 0.06;
  if (n < cut) discard;
  float burn = 1.0 - smoothstep(0.0, 0.07, n - cut);

  vec2 inner = uSize * 0.5 - uBorder;
  float din = sdRound(p, inner, uRadius * 0.55);
  float aa = fwidth(din) + 1e-4;
  float photoMask = 1.0 - smoothstep(-aa, aa, din);

  vec2 puv = p / (inner * 2.0) + 0.5;
  vec3 photo = uHasMap > 0.5 ? texture2D(uMap, puv).rgb : vec3(0.06, 0.04, 0.12);
  float vig = smoothstep(0.0, 0.14, min(min(puv.x, 1.0 - puv.x), min(puv.y, 1.0 - puv.y)));
  photo *= mix(0.84, 1.0, vig);

  float ang = atan(p.y, p.x);
  float tt = 0.5 + 0.5 * sin(ang * 2.0 + uTime * 0.6 + uSeed * 6.0);
  vec3 rimCol = mix(mix(vec3(0.79, 0.72, 1.0), vec3(1.0, 0.6, 0.85), tt), vec3(1.0, 0.85, 0.6), smoothstep(0.7, 1.0, tt));
  float edge = 1.0 - smoothstep(0.0, uBorder * 1.4, -outer);
  vec3 rim = toLinear(rimCol) * (0.55 + 0.9 * edge + uFocus * 0.5);

  float sweep = fract(uTime * 0.07 + uSeed);
  float band = exp(-pow(((vUv.x + vUv.y) * 0.5 - (sweep * 1.8 - 0.4)) * 9.0, 2.0));
  float fres = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vView))), 2.0);

  vec3 col = mix(rim, photo, photoMask);
  col += vec3(1.0, 0.93, 1.0) * band * 0.06;
  col += toLinear(vec3(0.8, 0.7, 1.0)) * fres * 0.2;
  col = mix(col, vec3(1.6, 1.0, 1.35), burn * step(0.001, uDissolve));
  float alpha = mix(0.85, 1.0, photoMask) * uOpacity;
  gl_FragColor = vec4(col, alpha);
  ${outputGLSL}
}
`

/**
 * The frame turning into particles: every point samples the photograph's colour at its spot,
 * launches when the dissolve front reaches it, and streams forward along the journey.
 */
export const burstVertex = /* glsl */ `
attribute vec2 aUv;
attribute float aSeed;
uniform sampler2D uMap;
uniform float uHasMap;
uniform vec2 uSize;
uniform float uDissolve;
uniform float uSeed;
uniform float uTime;
uniform float uPixelRatio;
uniform vec3 uFlow;
varying vec3 vColor;
varying float vAlpha;
${noiseGLSL}
${dissolveNoise}
void main(){
  vec2 local = (aUv - 0.5) * uSize;
  float n = dissolveN(local / uSize.x * 4.0, uSeed);
  float cut = uDissolve * 1.12 - 0.06;
  // age since this spot melted (0 = not yet), in dissolve units
  float age = clamp((cut - n) / 0.55, 0.0, 1.0);
  float e = age * age * (3.0 - 2.0 * age);
  vec3 p = vec3(local, 0.0);
  vec3 swirl = vec3(sin(aSeed * 40.0 + uTime), cos(aSeed * 23.0 + uTime * 0.8), sin(aSeed * 61.0)) ;
  p += swirl * e * 1.6;
  vec4 world = modelMatrix * vec4(p, 1.0);
  world.xyz += uFlow * e * (6.0 + aSeed * 10.0);
  vec4 mv = viewMatrix * world;
  gl_Position = projectionMatrix * mv;
  vec3 photo = uHasMap > 0.5 ? texture2D(uMap, aUv).rgb : vec3(1.0, 0.7, 0.9);
  vColor = mix(photo * 1.3 + 0.08, vec3(1.0, 0.75, 0.92), e * 0.6);
  vAlpha = step(0.0001, age) * (1.0 - smoothstep(0.55, 1.0, age));
  gl_PointSize = clamp((1.2 + aSeed * 1.8) * uPixelRatio * (60.0 / -mv.z), 0.0, 14.0 * uPixelRatio);
}
`

export const burstFragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = pow(smoothstep(0.5, 0.0, d), 1.6) * vAlpha;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor * a, a);
  ${outputGLSL}
}
`

/** Floating motes / petals spread along the journey. Each drifts around its own home point. */
export const moteVertex = /* glsl */ `
attribute float aSeed;
attribute float aSize;
attribute vec3 aColor;
attribute float aKind;
uniform float uTime;
uniform float uPixelRatio;
uniform float uReveal;
varying vec3 vColor;
varying float vAlpha;
varying float vKind;
varying float vSpin;
void main(){
  vec3 p = position;
  float range = 7.0;
  float rise = mod(uTime * (0.12 + aSeed * 0.2) + aSeed * 31.0, range) - range * 0.5;
  p.y += rise;
  p.x += sin(uTime * 0.3 + aSeed * 40.0) * 0.6;
  p.z += cos(uTime * 0.25 + aSeed * 23.0) * 0.6;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float edge = smoothstep(range * 0.5, range * 0.3, abs(rise));
  float near = smoothstep(0.8, 3.0, -mv.z) * smoothstep(60.0, 30.0, -mv.z);
  vAlpha = edge * near * (0.5 + 0.5 * sin(uTime * (0.8 + aSeed) + aSeed * 30.0)) * uReveal;
  vColor = aColor;
  vKind = aKind;
  vSpin = uTime * (0.4 + aSeed) + aSeed * 10.0;
  gl_PointSize = clamp(aSize * uPixelRatio * (160.0 / -mv.z), 0.0, 12.0 * uPixelRatio);
}
`

export const moteFragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
varying float vKind;
varying float vSpin;
${toLinearGLSL}
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float a;
  if (vKind > 0.5) {
    float s = sin(vSpin), co = cos(vSpin);
    vec2 q = vec2(co * c.x - s * c.y, s * c.x + co * c.y);
    q.y *= 1.9;
    a = smoothstep(0.32, 0.18, length(q + vec2(0.0, 0.05 * sin(q.x * 9.0)))) * 0.8;
  } else {
    a = pow(smoothstep(0.5, 0.0, length(c)), 2.2);
  }
  a *= vAlpha;
  if (a < 0.004) discard;
  gl_FragColor = vec4(toLinear(vColor) * a * 1.4, a);
  ${outputGLSL}
}
`

/** Finale: particles stream in from everywhere and trace a glowing heart constellation. */
export const heartVertex = /* glsl */ `
attribute vec3 aStart;
attribute vec3 aTarget;
attribute float aSeed;
uniform float uTime;
uniform float uGather;
uniform float uPixelRatio;
varying float vAlpha;
varying float vSeed;
void main(){
  float g = smoothstep(aSeed * 0.4, aSeed * 0.4 + 0.6, uGather);
  vec3 tgt = aTarget + vec3(sin(uTime * 0.9 + aSeed * 30.0), cos(uTime * 0.7 + aSeed * 17.0), sin(uTime * 0.5 + aSeed * 9.0)) * 0.06;
  vec3 p = mix(aStart, tgt, g);
  // a gentle arc while travelling
  p.y += sin(g * 3.14159) * (1.0 + aSeed * 2.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float twinkle = 0.6 + 0.4 * sin(uTime * (1.5 + aSeed * 2.0) + aSeed * 50.0);
  vAlpha = smoothstep(0.0, 0.2, uGather) * twinkle;
  vSeed = aSeed;
  gl_PointSize = clamp((0.6 + pow(fract(aSeed * 13.0), 4.0) * 2.4) * uPixelRatio * (150.0 / -mv.z), 0.0, 14.0 * uPixelRatio);
}
`

export const heartFragment = /* glsl */ `
varying float vAlpha;
varying float vSeed;
${toLinearGLSL}
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = pow(smoothstep(0.5, 0.0, d), 2.0) * vAlpha;
  if (a < 0.004) discard;
  vec3 col = mix(vec3(1.0, 0.7, 0.88), vec3(1.0, 0.86, 0.62), fract(vSeed * 7.0));
  gl_FragColor = vec4(toLinear(col) * a * 1.2, a);
  ${outputGLSL}
}
`
