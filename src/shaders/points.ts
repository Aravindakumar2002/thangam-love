import { noiseGLSL, outputGLSL, toLinearGLSL } from './common'

// ---------------- Stars ----------------
export const starVertex = /* glsl */ `
attribute float aSize;
attribute float aSeed;
attribute vec3 aColor;
uniform float uTime;
uniform float uPixelRatio;
uniform float uReveal;
uniform float uStretch;
varying vec3 vColor;
varying float vAlpha;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float twinkle = 0.65 + 0.35 * sin(uTime * (0.6 + aSeed * 2.4) + aSeed * 50.0);
  // Reveal: stars appear progressively, nearest-brightest last.
  float show = smoothstep(aSeed, aSeed + 0.15, uReveal * 1.15);
  vAlpha = twinkle * show;
  vColor = aColor;
  gl_PointSize = aSize * uPixelRatio * (300.0 / -mv.z) * (1.0 + uStretch);
  gl_PointSize = clamp(gl_PointSize, 0.0, 28.0 * uPixelRatio);
}
`
export const starFragment = /* glsl */ `
uniform float uBrightness;
varying vec3 vColor;
varying float vAlpha;
${toLinearGLSL}
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float core = smoothstep(0.5, 0.0, d);
  float glow = pow(core, 3.0) * 1.6 + core * 0.3;
  // Tiny diffraction cross on bright stars.
  float cross = max(0.0, 1.0 - abs(c.x) * 18.0) * max(0.0, 1.0 - abs(c.y) * 2.2) + max(0.0, 1.0 - abs(c.y) * 18.0) * max(0.0, 1.0 - abs(c.x) * 2.2);
  float a = (glow + cross * 0.25) * vAlpha * uBrightness;
  if (a < 0.003) discard;
  gl_FragColor = vec4(toLinear(vColor) * a * 1.6, a);
  ${outputGLSL}
}
`

// ---------------- Ambient dust (wraps around the camera forever) ----------------
export const dustVertex = /* glsl */ `
attribute float aSeed;
uniform float uTime;
uniform float uPixelRatio;
uniform float uBox;
uniform float uTravel;
uniform vec3 uCam;
uniform vec3 uPointer;
uniform float uPointerActive;
varying float vAlpha;
varying float vSeed;
varying float vNear;
void main(){
  vec3 drift = vec3(sin(uTime * 0.13 + aSeed * 30.0), cos(uTime * 0.11 + aSeed * 21.0), sin(uTime * 0.09 + aSeed * 13.0)) * 0.6;
  vec3 p = position + drift + vec3(0.0, uTravel, 0.0);
  vec3 half3 = vec3(uBox * 0.5);
  p = mod(p - uCam + half3, vec3(uBox)) - half3 + uCam;
  // Motes swirl away from the visitor's finger and brighten as it passes.
  vec3 dp = p - uPointer;
  float near = exp(-dot(dp, dp) / 2.2) * uPointerActive;
  vec3 swirlDir = normalize(dp + vec3(0.0001)) + cross(normalize(dp + vec3(0.0001)), vec3(0.0, 0.0, 1.0)) * 0.8;
  p += swirlDir * near * 0.9;
  vNear = near;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = -mv.z;
  vAlpha = smoothstep(0.3, 2.5, dist) * (1.0 - smoothstep(uBox * 0.3, uBox * 0.5, dist));
  vSeed = aSeed;
  gl_PointSize = (0.5 + aSeed * 1.6) * (1.0 + near * 1.5) * uPixelRatio * (40.0 / max(dist, 0.1));
  gl_PointSize = min(gl_PointSize, 40.0 * uPixelRatio);
}
`
export const dustFragment = /* glsl */ `
uniform float uIntensity;
uniform float uTime;
varying float vAlpha;
varying float vSeed;
varying float vNear;
${toLinearGLSL}
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  a = a * a * vAlpha * uIntensity * (0.6 + 0.4 * sin(uTime * 1.3 + vSeed * 40.0)) * (1.0 + vNear * 2.5);
  if (a < 0.003) discard;
  vec3 col = mix(vec3(0.75, 0.68, 1.0), vec3(1.0, 0.72, 0.88), step(0.6, vSeed));
  col = mix(col, vec3(1.0, 0.85, 0.55), step(0.9, vSeed));
  gl_FragColor = vec4(toLinear(col) * a * 1.4, a);
  ${outputGLSL}
}
`

// ---------------- Sparks (pooled particle trails, motion fully in the shader) ----------------
export const sparkVertex = /* glsl */ `
attribute vec3 aVel;
attribute vec2 aTime; // birth, life
attribute vec3 aColor;
uniform float uTime;
uniform float uPixelRatio;
varying vec3 vColor;
varying float vAlpha;
void main(){
  float age = uTime - aTime.x;
  float k = clamp(age / aTime.y, 0.0, 1.0);
  float alive = step(0.0, age) * step(age, aTime.y);
  vec3 p = position + aVel * (age - 0.35 * age * age * 0.5) + vec3(0.0, 0.05 * age * age, 0.0);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vAlpha = alive * (1.0 - k) * smoothstep(0.0, 0.08, k + 0.02);
  vColor = aColor;
  gl_PointSize = alive * (1.0 - k * 0.6) * 1.6 * uPixelRatio * (30.0 / max(-mv.z, 0.1));
  gl_PointSize = min(gl_PointSize, 36.0 * uPixelRatio);
}
`
export const sparkFragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
${toLinearGLSL}
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  a = pow(a, 1.6) * vAlpha;
  if (a < 0.004) discard;
  gl_FragColor = vec4(toLinear(vColor) * a * 2.4, a);
  ${outputGLSL}
}
`

// ---------------- HARSU particle typography ----------------
export const textVertex = /* glsl */ `
attribute vec3 aStart;
attribute vec3 aRand; // x: delay, y: size, z: hue
uniform float uTime;
uniform float uProgress;
uniform float uPixelRatio;
uniform float uScale;
varying float vAlpha;
varying float vHue;
varying float vForm;
void main(){
  float local = clamp((uProgress * 1.7 - aRand.x) / 0.7, 0.0, 1.0);
  float e = local * local * (3.0 - 2.0 * local);
  vec3 swirl = vec3(sin(uTime * 1.3 + aRand.z * 20.0), cos(uTime * 1.1 + aRand.x * 30.0), sin(uTime * 0.9 + aRand.y * 10.0)) * (1.0 - e) * 0.6;
  vec3 settled = position + vec3(sin(uTime * 0.8 + position.x * 3.0), cos(uTime * 0.7 + position.y * 4.0), 0.0) * 0.012;
  vec3 p = mix(aStart + swirl, settled, e);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float twinkle = 0.75 + 0.25 * sin(uTime * 3.0 + aRand.z * 60.0);
  vAlpha = (0.25 + 0.75 * e) * twinkle * smoothstep(0.0, 0.05, uProgress);
  vHue = aRand.z;
  vForm = e;
  gl_PointSize = (0.6 + aRand.y) * uPixelRatio * uScale * (14.0 / max(-mv.z, 0.1)) * (1.0 + (1.0 - e) * 1.5);
  gl_PointSize = min(gl_PointSize, 24.0 * uPixelRatio);
}
`
export const textFragment = /* glsl */ `
varying float vAlpha;
varying float vHue;
varying float vForm;
${toLinearGLSL}
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.05, d);
  a = a * vAlpha;
  if (a < 0.004) discard;
  vec3 gold = vec3(1.0, 0.86, 0.62);
  vec3 pink = vec3(1.0, 0.62, 0.86);
  vec3 lav = vec3(0.78, 0.72, 1.0);
  vec3 col = mix(gold, vHue > 0.5 ? pink : lav, abs(vHue - 0.5) * 1.2);
  col = mix(col, vec3(1.0, 0.97, 0.92), smoothstep(0.25, 0.0, d) * vForm);
  gl_FragColor = vec4(toLinear(col) * a * 1.8, a);
  ${outputGLSL}
}
`

export { noiseGLSL }
