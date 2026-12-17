/**
 * Phase 3 shaders. Every particle system is ONE THREE.Points draw call whose motion is computed
 * on the GPU from a few uniforms, so the CPU only updates a handful of numbers per frame.
 */

const softPoint = /* glsl */ `
  float d = length(gl_PointCoord - 0.5);
  float glow = smoothstep(0.5, 0.0, d);
  float core = smoothstep(0.16, 0.0, d);
`

// ------------------------------------------------------------------ formation particles
/**
 * Particles that travel along a curve start → ctrl → end (quadratic Bézier, each with its own
 * delay), then optionally re-form into a second shape (end2: e.g. the heart becomes the name).
 */
export const formationVertex = /* glsl */ `
  attribute vec3 aCtrl;
  attribute vec3 aEnd;
  attribute vec3 aEnd2;
  attribute vec3 aColor;
  attribute float aDelay;
  attribute float aSize;
  attribute float aSeed;
  uniform float uProgress;
  uniform float uMorph;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uSizeMul;
  uniform float uScale;
  varying vec3 vColor;
  varying float vTw;
  varying float vT;
  void main() {
    float t = clamp((uProgress - aDelay * 0.4) / 0.6, 0.0, 1.0);
    float e = t * t * (3.0 - 2.0 * t);
    vec3 a = mix(position, aCtrl, e);
    vec3 b = mix(aCtrl, aEnd, e);
    vec3 p = mix(a, b, e);
    // once formed, every particle breathes gently around its place
    p += vec3(sin(uTime * 0.7 + aSeed * 40.0), cos(uTime * 0.6 + aSeed * 31.0), sin(uTime * 0.5 + aSeed * 17.0)) * 0.05 * uScale * e;
    float m = clamp((uMorph - aSeed * 0.35) / 0.65, 0.0, 1.0);
    m = m * m * (3.0 - 2.0 * m);
    vec3 q = aEnd2 + vec3(sin(uTime * 0.9 + aSeed * 23.0), cos(uTime * 0.8 + aSeed * 11.0), 0.0) * 0.03 * uScale;
    // swirl outward on the way from one shape to the other
    vec3 swirl = vec3(cos(aSeed * 50.0), sin(aSeed * 50.0), cos(aSeed * 13.0)) * sin(m * 3.14159) * 0.22 * uScale;
    p = mix(p, q, m) + swirl;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vTw = 0.55 + 0.45 * sin(uTime * (1.5 + aSeed * 2.5) + aSeed * 60.0);
    vColor = aColor;
    vT = t;
    gl_PointSize = aSize * uSizeMul * uPixelRatio * (1.0 + 0.6 * (1.0 - e) * step(0.001, t)) * (120.0 / max(0.5, -mv.z));
  }
`
export const formationFragment = /* glsl */ `
  uniform float uAlpha;
  varying vec3 vColor;
  varying float vTw;
  varying float vT;
  void main() {
    ${softPoint}
    float a = (glow * 0.55 + core * 0.9) * uAlpha * vTw * smoothstep(0.0, 0.04, vT + 0.02);
    if (a < 0.003) discard;
    gl_FragColor = vec4(vColor * (0.8 + core * 1.4), a);
  }
`

// ------------------------------------------------------------------ fireworks
export const FW_MAX = 10
export const fireworkVertex = /* glsl */ `
  attribute vec3 aDir;
  attribute float aSpeed;
  attribute float aBurst;
  attribute float aSeed;
  uniform vec3 uOrigin[${FW_MAX}];
  uniform float uStart[${FW_MAX}];
  uniform vec3 uColor[${FW_MAX}];
  uniform float uRadius[${FW_MAX}];
  uniform float uTime;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vA;
  void main() {
    int b = int(aBurst + 0.5);
    float age = uTime - uStart[b];
    float life = 3.0;
    if (age < 0.0 || age > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; return; }
    float k = 1.0 - exp(-age * 2.4);
    vec3 p = uOrigin[b] + aDir * aSpeed * k * uRadius[b];
    p.y -= 0.06 * uRadius[b] * age * age;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float fade = pow(1.0 - age / life, 1.6);
    float flick = 0.65 + 0.35 * sin(uTime * 22.0 + aSeed * 90.0);
    vA = fade * mix(1.0, flick, smoothstep(0.8, 2.0, age));
    // a touch of white in the first moments, then the burst's own colour
    vColor = mix(vec3(1.0, 0.95, 0.85), uColor[b], smoothstep(0.0, 0.5, age));
    gl_PointSize = (2.4 + 2.6 * (1.0 - k)) * uPixelRatio * (260.0 / max(1.0, -mv.z));
  }
`
export const fireworkFragment = /* glsl */ `
  uniform float uAlpha;
  varying vec3 vColor;
  varying float vA;
  void main() {
    ${softPoint}
    float a = (glow * 0.6 + core) * vA * uAlpha;
    if (a < 0.003) discard;
    gl_FragColor = vec4(vColor * (0.9 + core), a);
  }
`

// ------------------------------------------------------------------ one-shot sparkle burst (cake)
export const burstVertex = /* glsl */ `
  attribute vec3 aDir;
  attribute float aSpeed;
  attribute vec3 aColor;
  attribute float aSeed;
  uniform vec3 uOrigin;
  uniform float uStart;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uRadius;
  varying vec3 vColor;
  varying float vA;
  void main() {
    float age = uTime - uStart;
    float life = 3.6 + aSeed * 1.4;
    if (uStart < 0.0 || age < 0.0 || age > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; return; }
    float k = 1.0 - exp(-age * 2.0);
    vec3 p = uOrigin + aDir * aSpeed * k * uRadius;
    // sparkles drift down slowly and sway, like glitter in warm air
    p.y -= 0.12 * age * age * uRadius * 0.25;
    p.x += sin(age * 2.0 + aSeed * 30.0) * 0.08 * age;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vA = pow(1.0 - age / life, 1.4) * (0.6 + 0.4 * sin(uTime * 14.0 + aSeed * 70.0));
    vColor = aColor;
    gl_PointSize = 2.2 * uPixelRatio * (60.0 / max(0.3, -mv.z));
  }
`
export const burstFragment = fireworkFragment.replace('uniform float uAlpha;', 'const float uAlpha = 1.0;')

// ------------------------------------------------------------------ candle flames
export const flameVertex = /* glsl */ `
  attribute float aIndex;
  attribute float aGlow;
  uniform float uFlame[7];
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uLean;
  varying float vF;
  varying float vGlow;
  varying float vSeed;
  void main() {
    int i = int(aIndex + 0.5);
    float f = uFlame[i];
    vF = f;
    vGlow = aGlow;
    vSeed = aIndex;
    vec3 p = position;
    p.x += uLean * 0.03 * (1.0 - aGlow);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float flick = 0.9 + 0.1 * sin(uTime * 17.0 + aIndex * 3.7) + 0.05 * sin(uTime * 31.0 + aIndex);
    float size = mix(0.2, 0.55, aGlow) * f * flick;
    gl_PointSize = size * uPixelRatio * (600.0 / max(0.3, -mv.z));
  }
`
export const flameFragment = /* glsl */ `
  uniform float uTime;
  uniform float uLean;
  varying float vF;
  varying float vGlow;
  varying float vSeed;
  void main() {
    if (vF < 0.01) discard;
    vec2 uv = gl_PointCoord;
    float y = 1.0 - uv.y; // 0 bottom .. 1 top
    if (vGlow > 0.5) {
      float d = length(uv - vec2(0.5, 0.55));
      float a = smoothstep(0.5, 0.0, d) * 0.35 * vF;
      gl_FragColor = vec4(vec3(1.0, 0.62, 0.28), a);
      return;
    }
    // a teardrop that sways and leans away from her breath
    float sway = sin(uTime * 6.0 + vSeed * 2.1) * 0.03 + uLean * 0.22 * y;
    float x = uv.x - 0.5 - sway * y;
    float w = 0.2 * pow(max(y, 0.0), 0.55) * pow(max(1.0 - y, 0.0), 0.9) * 2.2;
    float edge = smoothstep(w, w * 0.35, abs(x));
    float inside = edge * smoothstep(0.02, 0.12, y) * smoothstep(1.0, 0.75, y);
    if (inside < 0.01) discard;
    float core = smoothstep(w * 0.7, 0.0, abs(x)) * smoothstep(0.75, 0.2, y);
    vec3 col = mix(vec3(1.0, 0.45, 0.12), vec3(1.0, 0.82, 0.45), y);
    col = mix(col, vec3(1.0, 0.98, 0.9), core);
    col = mix(col, vec3(0.45, 0.55, 1.0), smoothstep(0.22, 0.05, y) * 0.6); // blue at the root
    gl_FragColor = vec4(col * 1.6 * vF, inside * vF);
  }
`

// ------------------------------------------------------------------ smoke after the candles
export const smokeVertex = /* glsl */ `
  attribute float aOffset;
  attribute float aSeed;
  uniform float uStart;
  uniform float uTime;
  uniform float uPixelRatio;
  varying float vA;
  void main() {
    float age = uTime - uStart - aOffset * 1.6;
    float life = 4.2;
    if (uStart < 0.0 || age < 0.0 || age > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; return; }
    vec3 p = position;
    p.y += age * 0.42;
    p.x += sin(age * 1.8 + aSeed * 20.0) * 0.06 * age;
    p.z += cos(age * 1.5 + aSeed * 12.0) * 0.06 * age;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vA = smoothstep(0.0, 0.3, age) * pow(1.0 - age / life, 1.5) * 0.32;
    gl_PointSize = (0.06 + age * 0.12) * uPixelRatio * (600.0 / max(0.3, -mv.z));
  }
`
export const smokeFragment = /* glsl */ `
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d) * vA;
    if (a < 0.003) discard;
    gl_FragColor = vec4(vec3(0.86, 0.82, 0.92), a);
  }
`

// ------------------------------------------------------------------ fireflies / motes / fairy lights
export const moteVertex = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aSeed;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uDrift;
  varying vec3 vColor;
  varying float vTw;
  void main() {
    vec3 p = position;
    p += vec3(sin(uTime * 0.4 + aSeed * 30.0), sin(uTime * 0.55 + aSeed * 17.0) * 0.6, cos(uTime * 0.35 + aSeed * 23.0)) * uDrift;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vTw = 0.4 + 0.6 * (0.5 + 0.5 * sin(uTime * (1.2 + aSeed * 2.0) + aSeed * 50.0));
    vColor = aColor;
    gl_PointSize = aSize * uPixelRatio * (90.0 / max(0.5, -mv.z));
  }
`
export const moteFragment = /* glsl */ `
  uniform float uAlpha;
  varying vec3 vColor;
  varying float vTw;
  void main() {
    ${softPoint}
    float a = (glow * 0.5 + core) * vTw * uAlpha;
    if (a < 0.003) discard;
    gl_FragColor = vec4(vColor * (0.8 + core), a);
  }
`

// ------------------------------------------------------------------ soft vertical light beam / glow planes
export const beamVertex = /* glsl */ `
  varying vec2 vUv;
  varying float vFace;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    // soft edges: the beam fades where its surface turns away from the eye (no hard cylinder walls)
    vFace = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
    gl_Position = projectionMatrix * mv;
  }
`
export const beamFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAlpha;
  uniform float uTime;
  varying vec2 vUv;
  varying float vFace;
  void main() {
    // brightest at the base, fading upward, with slow drifting rays
    float rays = 0.55 + 0.45 * sin(vUv.x * 40.0 + uTime * 0.8) * sin(vUv.x * 17.0 - uTime * 0.5);
    float a = pow(1.0 - vUv.y, 2.2) * rays * uAlpha * pow(vFace, 2.5);
    gl_FragColor = vec4(uColor, a);
  }
`
