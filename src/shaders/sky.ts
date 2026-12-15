import { noiseGLSL, outputGLSL, toLinearGLSL } from './common'

export const skyVertex = /* glsl */ `
varying vec3 vDir;
void main(){
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww; // always at the far plane
}
`

export const skyFragment = (octaves: number) => /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform float uTint;
varying vec3 vDir;
${noiseGLSL}
${toLinearGLSL}
float fbm(vec3 p){
  float a = 0.5, s = 0.0;
  for (int i = 0; i < ${octaves}; i++){ s += a * vnoise(p); p = p * 2.03 + 1.7; a *= 0.5; }
  return s;
}
void main(){
  vec3 d = normalize(vDir);
  float t = uTime * 0.004;
  float n1 = fbm(d * 2.2 + vec3(t, 0.0, -t));
  float n2 = fbm(d * 4.5 + vec3(-t * 1.5, 3.1, t) + n1 * 1.4);
  float band = exp(-pow((d.y + 0.15 * sin(d.x * 2.0)) * 2.2, 2.0)); // galactic band

  vec3 deep = vec3(0.012, 0.012, 0.045);
  vec3 midnight = vec3(0.04, 0.05, 0.16);
  vec3 violet = vec3(0.24, 0.08, 0.42);
  vec3 pink = vec3(0.78, 0.25, 0.55);
  vec3 lavender = vec3(0.6, 0.55, 1.0);
  vec3 gold = vec3(1.0, 0.78, 0.45);

  vec3 col = mix(deep, midnight, smoothstep(-0.6, 0.6, d.y + n1 * 0.4));
  float cloud = smoothstep(0.42, 0.85, n2) * (0.35 + band * 0.9);
  col += violet * cloud * 0.9;
  col += pink * pow(smoothstep(0.55, 0.95, n2 * (0.6 + n1)), 2.0) * band * 0.8;
  col += lavender * pow(max(n1 - 0.45, 0.0), 2.0) * 0.6;
  col += gold * pow(max(n2 - 0.78, 0.0), 2.0) * band * 0.9;

  // Twilight variant for the dream world: luminous horizon, lavender zenith.
  vec3 horizon = mix(vec3(0.95, 0.55, 0.75), vec3(1.0, 0.8, 0.6), smoothstep(0.0, 1.0, n1));
  vec3 twilight = mix(horizon, mix(vec3(0.38, 0.3, 0.75), vec3(0.08, 0.06, 0.25), smoothstep(0.0, 0.8, d.y)), smoothstep(-0.12, 0.35, d.y));
  twilight = mix(twilight, vec3(0.1, 0.06, 0.2), smoothstep(-0.05, -0.5, d.y));
  twilight += pink * cloud * 0.35 + lavender * cloud * 0.2;
  col = mix(col, twilight * 0.85, uTint);

  gl_FragColor = vec4(toLinear(col) * uIntensity, 1.0);
  ${outputGLSL}
}
`
