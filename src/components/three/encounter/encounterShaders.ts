import { noiseGLSL, outputGLSL, toLinearGLSL } from '../../../shaders/common'

/**
 * Cinematic butterfly wing.
 * Vertex: the flat wing plane is arched (camber) and flexes with the stroke (trailing edge lags,
 * the tip bends), with normals rebuilt analytically so lighting follows the bend.
 * Fragment: painted wing texture + thin-film iridescence on the scale zones, backlit
 * translucency, specular sheen, glowing spots, an edge glow and a sweeping light band.
 */
export const wingVertex = /* glsl */ `
uniform float uFlex;
uniform float uCamber;
uniform vec2 uSize;
varying vec2 vUv;
varying vec3 vPosW;
varying vec3 vNormalW;
float bendAt(vec2 uv){
  float chord = 1.0 - uv.y; // 0 at the leading edge
  return uCamber * sin(3.14159 * uv.y) * (0.35 + 0.65 * uv.x)
       + uFlex * chord * chord * uv.x * 0.6
       + uFlex * uv.x * uv.x * 0.45;
}
void main(){
  vUv = uv;
  vec3 p = position;
  float b = bendAt(uv);
  p.y += b;
  float e = 0.01;
  vec3 tx = vec3(e * uSize.x, bendAt(uv + vec2(e, 0.0)) - b, 0.0);
  vec3 tz = vec3(0.0, bendAt(uv + vec2(0.0, e)) - b, e * uSize.y);
  vec3 n = normalize(cross(tz, tx));
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vPosW = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * n);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

export const wingFragment = /* glsl */ `
uniform sampler2D uColor;
uniform sampler2D uData;
uniform float uTime;
uniform float uBright;
uniform float uSweep;
uniform float uIrid;
uniform vec3 uKeyDir;
uniform vec3 uBackDir;
varying vec2 vUv;
varying vec3 vPosW;
varying vec3 vNormalW;
${toLinearGLSL}
void main(){
  vec4 tex = texture2D(uColor, vUv);
  if (tex.a < 0.5) discard;
  vec3 data = texture2D(uData, vUv).rgb;
  vec3 V = normalize(cameraPosition - vPosW);
  vec3 N = normalize(vNormalW);
  float facing = dot(N, V);
  float dorsal = step(0.0, facing);
  N *= sign(facing + 1e-4);
  float ndv = clamp(abs(facing), 0.0, 1.0);

  vec3 base = toLinear(tex.rgb);
  float luma = dot(base, vec3(0.3, 0.55, 0.15));
  // Underside: dusty lavender-grey, pattern only faintly showing through.
  base = mix(base, toLinear(vec3(0.5, 0.44, 0.62)) * (0.55 + 1.6 * luma), (1.0 - dorsal) * 0.6);

  // Thin-film interference: hue rotates with viewing angle and position on the wing.
  float phase = ndv * 1.7 + vUv.x * 0.55 + vUv.y * 0.25 + uTime * 0.02;
  vec3 film = 0.5 + 0.5 * cos(6.28318 * (vec3(0.0, 0.33, 0.67) + phase));
  vec3 iridCol = toLinear(mix(vec3(0.32, 0.42, 1.0), vec3(1.0, 0.42, 0.86), film.r) * 0.75 + film * 0.3);
  float irid = data.r * uIrid * mix(0.3, 1.0, dorsal);

  float diff = max(dot(N, uKeyDir), 0.0) * 0.85 + 0.22;
  vec3 H = normalize(uKeyDir + V);
  float ndh = max(dot(N, H), 0.0);
  // A flat wing would mirror the light across its whole surface: keep the sheen weak and
  // let tiny scale glints (hashed cells) carry the sparkle instead.
  float spec = pow(ndh, 90.0) * (0.06 + irid * 0.16);
  vec2 cell = floor(vUv * vec2(240.0, 190.0));
  float glint = step(0.982, fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453));
  spec += glint * pow(ndh, 6.0) * data.r * (0.5 + 0.7 * uBright);
  float trans = pow(max(dot(-N, uBackDir), 0.0), 1.5) * 0.75;
  float rim = pow(1.0 - ndv, 3.0);

  vec3 col = base * diff;
  col += iridCol * irid * (0.2 + 0.8 * pow(1.0 - ndv, 1.3)) * (0.45 + 0.45 * uBright);
  col += base * trans * (1.0 - data.g * 0.8);
  col += vec3(1.0, 0.86, 0.96) * spec;
  col *= 1.0 - data.g * 0.5;
  col += toLinear(vec3(1.0, 0.85, 0.62)) * data.b * (0.25 + 1.3 * uBright);
  col += toLinear(vec3(1.0, 0.55, 0.9)) * rim * (0.2 + 0.45 * uBright) * (0.3 + data.r);

  // Cinematic light sweep: a soft diagonal band travelling root -> tip.
  float band = vUv.x * 0.85 + (1.0 - vUv.y) * 0.35;
  float sw = exp(-pow((band - (uSweep * 1.5 - 0.15)) / 0.075, 2.0));
  col += toLinear(vec3(1.0, 0.9, 1.0)) * sw * (0.5 + 0.9 * data.r) * mix(0.35, 1.0, dorsal);

  col *= 0.62 + 0.42 * uBright;
  gl_FragColor = vec4(col, 1.0);
  ${outputGLSL}
}
`

/** Thousands of wing-born particles: flyers stream outward (many past the camera), the rest settle into a halo. */
export const burstVertex = /* glsl */ `
attribute vec3 aVel;
attribute vec4 aSeed; // size, life, delay, kind (0 flyer, 1 halo)
attribute vec3 aColor;
uniform float uT;
uniform float uPixelRatio;
uniform float uScale;
uniform vec3 uCenter;
uniform vec3 uAxisX;
uniform vec3 uAxisY;
uniform vec3 uAxisN;
varying vec3 vColor;
varying float vAlpha;
${noiseGLSL}
void main(){
  float age = uT - aSeed.z;
  if (age < 0.0 || age > aSeed.y) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vAlpha = 0.0; return; }
  float k = age / aSeed.y;
  float s = aSeed.x;
  vec3 p;
  vec3 turb = vec3(vnoise(position * 1.7 + vec3(age * 0.35, 0.0, s * 13.0)), vnoise(position * 1.7 + vec3(9.1, age * 0.35, s * 7.0)), vnoise(position * 1.7 + vec3(4.2, 1.3, age * 0.35 + s * 3.0))) - 0.5;
  if (aSeed.w < 0.5) {
    float d = (1.0 - exp(-age * 1.15)) / 1.15;
    p = position + aVel * d * 2.0 + vec3(0.0, 0.035 * age * age, 0.0) + turb * age * 0.55;
  } else {
    float ang = aVel.x + age * aVel.y;
    float r = aVel.z * (1.0 + 0.05 * sin(age * 0.7 + s * 20.0));
    vec3 ring = uCenter + uAxisX * cos(ang) * r + uAxisY * sin(ang) * r * 0.78 + uAxisN * sin(ang * 2.0 + aVel.x) * 0.08;
    float m = smoothstep(0.0, 2.6, age);
    p = mix(position, ring, m) + turb * 0.06;
  }
  float twinkle = 0.65 + 0.35 * sin(age * (3.0 + s * 9.0) + s * 40.0);
  vAlpha = smoothstep(0.0, 0.06, k) * (1.0 - smoothstep(0.62, 1.0, k)) * twinkle;
  vColor = aColor;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vAlpha *= smoothstep(0.2, 0.9, -mv.z);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = min(s * uPixelRatio * uScale / max(-mv.z, 0.05), 46.0 * uPixelRatio);
}
`

export const burstFragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
${toLinearGLSL}
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = pow(smoothstep(0.5, 0.0, d), 1.8) * vAlpha;
  if (a < 0.004) discard;
  float core = smoothstep(0.16, 0.0, d) * vAlpha;
  gl_FragColor = vec4(toLinear(vColor) * a * 2.2 + vec3(core * 0.8), a);
  ${outputGLSL}
}
`
