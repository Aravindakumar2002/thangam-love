import { noiseGLSL, outputGLSL, toLinearGLSL } from './common'

// ---------------- Instanced billboard clouds ----------------
export const cloudVertex = /* glsl */ `
uniform float uTravel;
uniform float uRange;
varying vec2 vUv;
varying float vFade;
varying vec3 vTint;
varying float vDepth;
void main(){
  vec3 center = instanceMatrix[3].xyz;
  float scale = length(instanceMatrix[0].xyz);
  // Optional vertical recycling for the fall: clouds stream upward past the camera.
  if (uRange > 0.0) {
    center.y = mod(center.y + uTravel + uRange * 0.5, uRange) - uRange * 0.5;
  }
  vec4 mvCenter = modelViewMatrix * vec4(center, 1.0);
  float r = fract(sin(dot(center.xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831;
  vec2 corner = position.xy * scale;
  corner = vec2(cos(r) * corner.x - sin(r) * corner.y, sin(r) * corner.x + cos(r) * corner.y);
  vec4 mv = mvCenter + vec4(corner, 0.0, 0.0);
  gl_Position = projectionMatrix * mv;
  vUv = uv;
  vDepth = -mv.z;
  vFade = smoothstep(0.5, scale * 0.9 + 1.0, vDepth); // fade when the camera is inside it
  if (uRange > 0.0) vFade *= 1.0 - smoothstep(uRange * 0.32, uRange * 0.5, abs(center.y));
  vTint = instanceColor;
}
`
export const cloudFragment = /* glsl */ `
uniform sampler2D uMap;
uniform float uOpacity;
uniform vec3 uFogColor;
uniform float uFogDensity;
varying vec2 vUv;
varying float vFade;
varying vec3 vTint;
varying float vDepth;
void main(){
  vec4 tex = texture2D(uMap, vUv);
  float a = tex.a * uOpacity * vFade;
  if (a < 0.004) discard;
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * vDepth * vDepth);
  vec3 col = mix(vTint, uFogColor, fog);
  gl_FragColor = vec4(col, a);
  ${outputGLSL}
}
`

// ---------------- Light streaks (stars stretching during the fall) ----------------
export const streakVertex = /* glsl */ `
attribute vec3 aOffset;
attribute vec2 aSeed;
uniform float uTravel;
uniform float uSpeed;
uniform float uRange;
varying float vAlpha;
varying vec2 vUv;
varying float vHue;
void main(){
  vec3 base = aOffset;
  base.y = mod(base.y + uTravel * (0.8 + aSeed.x * 0.6) + uRange * 0.5, uRange) - uRange * 0.5;
  float len = 0.15 + uSpeed * (2.0 + aSeed.y * 5.0);
  vec3 a = base;
  vec3 b = base + vec3(0.0, -len, 0.0);
  vec4 va = viewMatrix * vec4(a, 1.0);
  vec4 vb = viewMatrix * vec4(b, 1.0);
  vec2 dir = vb.xy / max(-vb.z, 0.05) - va.xy / max(-va.z, 0.05);
  dir = length(dir) > 1e-5 ? normalize(dir) : vec2(0.0, 1.0);
  vec2 perp = vec2(-dir.y, dir.x);
  vec4 v = mix(va, vb, uv.y);
  float width = 0.025 + aSeed.x * 0.03;
  v.xy += perp * (uv.x - 0.5) * width * max(-v.z, 0.5) * 0.25;
  gl_Position = projectionMatrix * v;
  float depthFade = smoothstep(0.5, 3.0, -v.z) * (1.0 - smoothstep(uRange * 0.3, uRange * 0.5, abs(base.y)));
  vAlpha = depthFade * (0.25 + 0.75 * uSpeed);
  vUv = uv;
  vHue = aSeed.y;
}
`
export const streakFragment = /* glsl */ `
uniform float uIntensity;
varying float vAlpha;
varying vec2 vUv;
varying float vHue;
${toLinearGLSL}
void main(){
  float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
  float along = pow(1.0 - vUv.y, 1.5) * smoothstep(0.0, 0.08, vUv.y + 0.02);
  float a = across * across * along * vAlpha * uIntensity;
  if (a < 0.004) discard;
  vec3 col = mix(vec3(0.75, 0.7, 1.0), vec3(1.0, 0.6, 0.85), vHue);
  col = mix(col, vec3(1.0, 0.88, 0.62), step(0.88, vHue));
  gl_FragColor = vec4(toLinear(col) * a * 2.2, a);
  ${outputGLSL}
}
`

// ---------------- Upward-flowing waterfalls ----------------
export const waterfallVertex = /* glsl */ `
varying vec2 vUv;
varying float vDepth;
void main(){
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`
export const waterfallFragment = /* glsl */ `
uniform float uTime;
uniform float uSeed;
uniform float uFogDensity;
varying vec2 vUv;
varying float vDepth;
${noiseGLSL}
${toLinearGLSL}
void main(){
  float x = vUv.x;
  float y = vUv.y;
  float edge = smoothstep(0.0, 0.25, x) * smoothstep(1.0, 0.75, x);
  float n = vnoise(vec3(x * 8.0 + uSeed, y * 3.0 - uTime * 0.9, uSeed));
  float streak = vnoise(vec3(x * 26.0 + uSeed, y * 1.5 - uTime * 1.6, 1.0));
  float flow = smoothstep(0.45, 0.95, n * 0.55 + streak * 0.65);
  float fade = smoothstep(0.0, 0.05, y) * pow(1.0 - y, 2.2);
  float a = edge * fade * (0.08 + flow * 0.62);
  float fog = exp(-uFogDensity * uFogDensity * vDepth * vDepth);
  a *= mix(0.35, 1.0, fog);
  if (a < 0.004) discard;
  vec3 col = mix(vec3(0.62, 0.78, 1.0), vec3(0.95, 0.75, 1.0), y);
  col += vec3(1.0) * smoothstep(0.75, 1.0, streak) * 0.5;
  gl_FragColor = vec4(toLinear(col) * a * 1.0, a);
  ${outputGLSL}
}
`

// ---------------- Giant glowing flower petals ----------------
export const petalVertex = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying float vSeed;
void main(){
  vUv = uv;
  vec3 origin = instanceMatrix[3].xyz;
  vSeed = fract(sin(dot(origin.xz, vec2(12.9898, 78.233))) * 43758.5453);
  vec3 p = position;
  // Gentle breathing: petals open and close, stronger at the tip.
  float sway = sin(uTime * 0.8 + vSeed * 12.0) * 0.12 * uv.y * uv.y;
  p.z += sway;
  p.x += sin(uTime * 0.6 + vSeed * 7.0) * 0.04 * uv.y;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
}
`
export const petalFragment = /* glsl */ `
uniform float uTime;
uniform float uGlow;
varying vec2 vUv;
varying float vSeed;
${toLinearGLSL}
void main(){
  float x = (vUv.x - 0.5) * 2.0;
  float y = vUv.y;
  float width = sin(y * 3.14159) * (0.75 + 0.25 * y);
  float shape = 1.0 - smoothstep(width - 0.08, width, abs(x));
  if (shape < 0.02) discard;
  float rim = smoothstep(width - 0.35, width - 0.02, abs(x)) + smoothstep(0.75, 1.0, y) * 0.6;
  float vein = 1.0 - smoothstep(0.0, 0.05, abs(x));
  vec3 inner = mix(vec3(1.0, 0.82, 0.55), vec3(0.98, 0.45, 0.75), smoothstep(0.0, 0.5, y));
  vec3 outer = mix(vec3(0.62, 0.42, 1.0), vec3(0.98, 0.55, 0.9), vSeed);
  vec3 col = mix(inner, outer, smoothstep(0.2, 0.95, y));
  col += vec3(1.0, 0.9, 0.95) * rim * 0.6 + vec3(1.0, 0.85, 0.6) * vein * 0.3;
  float pulse = 0.85 + 0.15 * sin(uTime * 1.2 + vSeed * 9.0);
  gl_FragColor = vec4(toLinear(col) * (0.6 + rim * 1.2) * uGlow * pulse, shape * 0.92);
  ${outputGLSL}
}
`
