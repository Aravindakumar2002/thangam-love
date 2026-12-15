import { outputGLSL, toLinearGLSL } from './common'

/**
 * Butterfly wings. One shared geometry + one shared material for every butterfly.
 * Per-instance data rides on `instanceColor`: r = hue variation, g = flap angle (radians), b = glow.
 */
export const butterflyVertex = /* glsl */ `
varying vec2 vWing;   // x: distance from body (0..1), y: along body
varying float vFres;
varying float vHue;
varying float vGlow;
varying float vSide;
void main(){
  vec3 p = position;
  float flap = instanceColor.g;
  float side = p.x >= 0.0 ? 1.0 : -1.0;
  float ax = abs(p.x);
  // Hindwings trail the forewings slightly for a more organic stroke.
  float lag = (p.z < 0.0) ? 0.82 : 1.0;
  float a = flap * lag;
  float c = cos(a), s = sin(a);
  // Wings bend a touch along their span.
  float bend = ax * ax * 0.18 * sin(flap * 1.3);
  vec3 q = vec3(side * ax * c, ax * s + bend, p.z);
  vec3 n = normalize(vec3(-side * s, c, 0.0));
  mat4 m = modelMatrix * instanceMatrix;
  vec4 world = m * vec4(q, 1.0);
  vec3 wn = normalize(mat3(m) * n);
  vec3 viewDir = normalize(cameraPosition - world.xyz);
  vFres = abs(dot(wn, viewDir));
  vWing = vec2(ax, p.z);
  vHue = instanceColor.r;
  vGlow = instanceColor.b;
  vSide = side;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

export const butterflyFragment = /* glsl */ `
uniform float uTime;
varying vec2 vWing;
varying float vFres;
varying float vHue;
varying float vGlow;
varying float vSide;
${toLinearGLSL}
vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c*p.x - s*p.y, s*p.x + c*p.y); }
float ellipse(vec2 p, vec2 c, vec2 r, float a){ return length(rot(p - c, a) / r); }
void main(){
  vec2 p = vWing;
  // Fan-shaped wings radiating from the wing root (polar outline), so they meet at the body.
  vec2 q = p - vec2(0.0, 0.02);
  float rr = length(q);
  float th = atan(q.y, q.x);
  float tf = clamp((th + 0.22) / 1.62, 0.0, 1.0);
  float rf = 1.0 * pow(sin(tf * 3.14159), 0.5) * (0.72 + 0.28 * tf) + 0.02 * sin(th * 22.0) * tf;
  float th2 = clamp((th + 1.52) / 1.46, 0.0, 1.0);
  float rh = 0.74 * pow(sin(th2 * 3.14159), 0.62) + 0.035 * sin(th * 15.0);
  float fore = rr / max(rf, 1e-3);
  float hind = rr / max(rh, 1e-3);
  float tail = ellipse(p, vec2(0.30, -0.72), vec2(0.05, 0.12), 0.35);
  float e = min(min(fore, hind), tail);
  float wing = 1.0 - smoothstep(0.93, 1.0, e);
  float body = (1.0 - smoothstep(0.02, 0.045, p.x)) * (1.0 - smoothstep(0.45, 0.55, abs(p.y + 0.05)));
  float alpha = max(wing, body);
  if (alpha < 0.02) discard;

  // Veins radiating from the wing root.
  float ang = atan(p.y, p.x);
  float veins = smoothstep(0.86, 1.0, abs(sin(ang * 7.0 + p.x * 3.0))) * smoothstep(0.08, 0.5, p.x);
  float rim = smoothstep(0.62, 0.97, e) * wing;
  // Eye-spots near the forewing tips.
  float spot = 1.0 - smoothstep(0.0, 0.08, length(p - vec2(0.62, 0.52)));
  float spot2 = 1.0 - smoothstep(0.0, 0.055, length(p - vec2(0.40, -0.42)));
  // Forewing/hindwing seam reads as a darker band.
  float seam = 1.0 - smoothstep(0.0, 0.05, abs(th + 0.16));

  // Iridescence: magenta -> violet -> cool blue as the viewing angle changes.
  float t = fract(vHue * 0.3 + (1.0 - vFres) * 0.5 + rr * 0.2 + uTime * 0.03);
  vec3 magenta = vec3(0.98, 0.32, 0.74);
  vec3 violet = vec3(0.6, 0.32, 1.0);
  vec3 blue = vec3(0.42, 0.62, 1.0);
  vec3 base = mix(mix(magenta, violet, smoothstep(0.0, 0.55, t)), blue, smoothstep(0.55, 1.0, t) * 0.7);
  vec3 deep = vec3(0.16, 0.04, 0.3);
  vec3 col = mix(deep, base, 0.25 + 0.75 * smoothstep(0.05, 0.75, rr));
  col *= 0.7 + 0.3 * vFres;
  col = mix(col, vec3(0.07, 0.02, 0.12), max(veins * 0.6, seam * 0.5));
  col += vec3(1.0, 0.8, 0.5) * (spot + spot2) * 0.9;

  float glow = 0.4 + vGlow * 1.3;
  vec3 emission = (base * 0.9 + vec3(1.0, 0.85, 0.95) * 0.25) * rim * glow;
  vec3 lit = col * (0.6 + vGlow * 0.4) + emission;
  lit = mix(lit, vec3(0.08, 0.03, 0.12) + vec3(0.9, 0.7, 1.0) * 0.25 * vGlow, body * (1.0 - wing));
  // Silhouette mode (vGlow near 0) for the distant awakening butterfly.
  lit *= mix(0.18, 1.0, smoothstep(0.0, 0.3, vGlow));

  gl_FragColor = vec4(toLinear(lit), alpha * (0.82 + 0.18 * rim));
  ${outputGLSL}
}
`
