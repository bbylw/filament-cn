/**
 * Pure WebGL 2 real-time raymarched 3D PBR Shaderball studio.
 * Uses ONE shared offscreen WebGL 2 context (avoiding browser context limits across
 * the 6-specimen shelf + hero inspector) and blits each rendered specimen onto its
 * target 2D canvas. Falls back gracefully to CPU renderGgxSphere if WebGL 2 is absent.
 */

import {
  renderGgxSphere,
  type EnvPreset,
  type MaterialParams,
  type MicroTextureId,
  type SpecimenShape,
} from "./ggxSphere";
import { srgbToLinear } from "./optics";

export type RenderOptions = {
  size: number;
  shape: SpecimenShape;
  camYaw?: number; // degrees
  camPitch?: number; // degrees
  samples?: 1 | 2;
  background?: [number, number, number]; // linear or sRGB hex-parsed background match
};

const ENV_INDEX: Record<EnvPreset, number> = {
  studio: 0,
  tungsten: 1,
  daylight: 2,
  neon: 3,
};

const SHAPE_INDEX: Record<SpecimenShape, number> = {
  shaderball: 0,
  sphere: 1,
  torus: 2,
};

const MICRO_INDEX: Record<MicroTextureId, number> = {
  none: 0,
  lathe: 1,
  flakes: 2,
  weave: 3,
  organic: 4,
  brushed: 5,
};

const VERT_SRC = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;

out vec4 outColor;

uniform vec2 uRes;
uniform vec3 uBaseColor;
uniform float uMetallic;
uniform float uRoughness;
uniform float uClearCoat;
uniform float uClearCoatRough;
uniform float uSheen;
uniform float uSubsurface;
uniform float uIridescence;
uniform float uAnisotropy;
uniform float uKeyIntensity;
uniform float uAzimuth;
uniform float uElevation;
uniform float uCamYaw;
uniform float uCamPitch;
uniform int uEnv;
uniform int uShape;
uniform int uMicro;
uniform int uSamples;
uniform vec3 uBgColor;

const float PI = 3.14159265359;
const float FLOOR_Y = -0.72;

// ---------------------------------------------------------------------------
// Utility & smooth CSG helpers
// ---------------------------------------------------------------------------
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i + vec3(0,0,0)), hash13(i + vec3(1,0,0)), f.x),
        mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x),
        mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

float smax(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(a, b, h) + k * h * (1.0 - h);
}

mat2 rot2(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

// ---------------------------------------------------------------------------
// Sculpted 3D SDF Specimen Geometries
// Returns vec2(signedDistance, matId): 1.0 = hero material, 2.0 = inner core
// ---------------------------------------------------------------------------
vec2 mapSpecimen(vec3 p) {
  if (uShape == 1) {
    // Pure calibration sphere grounded slightly on floor
    float d = length(p - vec3(0.0, 0.04, 0.0)) - 0.76;
    return vec2(d, 1.0);
  }

  if (uShape == 2) {
    // Tilted double-curvature optical torus
    vec3 q = p - vec3(0.0, -0.02, 0.0);
    q.yz = rot2(0.52) * q.yz;
    q.xz = rot2(-0.22) * q.xz;
    vec2 t = vec2(length(q.xz) - 0.50, q.y);
    float d = length(t) - 0.245;
    // Fine twin accent groove around outer rim
    float groove = abs(q.y) - 0.015;
    float outerBand = length(q.xz) - 0.715;
    d = smax(d, -max(groove, -outerBand), 0.008);
    // Ground cleanly
    d = smax(d, -(p.y - FLOOR_Y), 0.02);
    return vec2(d, 1.0);
  }

  // Iconic sculpted PBR Shaderball:
  // Outer thick shell + sleek 3/4 crescent cutaway revealing recessed matte dark core
  // + fine equatorial machined groove + beveled base grounded at FLOOR_Y.
  vec3 ps = p - vec3(0.0, 0.04, 0.0);
  float r = length(ps);

  // Outer shell (R = 0.78, inner cavity R = 0.62)
  float outerS = r - 0.78;
  float innerVoid = 0.62 - r;
  float shell = smax(outerS, innerVoid, 0.018);

  // Refined 3/4 upper-right crescent cutaway (keeps ~72% continuous hero material facing viewer)
  vec3 cutDir = normalize(vec3(0.58, 0.34, 0.74));
  float cutSphere = length(ps - cutDir * 0.84) - 0.43;
  shell = smax(shell, -cutSphere, 0.028);

  // Crisp subtle equatorial machined groove
  float groove = max(abs(ps.y + 0.16) - 0.018, 0.756 - r);
  shell = smax(shell, -groove, 0.008);

  // Subtle upper crown accent line
  float upperG = max(abs(ps.y - 0.48) - 0.009, 0.766 - r);
  shell = smax(shell, -upperG, 0.005);

  // Gently beveled resting base flush on studio floor
  shell = smax(shell, -(p.y - FLOOR_Y), 0.036);

  // Recessed satin matte carbon inner core (clean mandrel, subtle fine lathe turning)
  float core = r - 0.42;
  float fineRing = 0.0022 * sin(ps.y * 110.0);
  core += fineRing * smoothstep(0.0, 0.28, 0.36 - abs(ps.y));
  core = smax(core, -(p.y - FLOOR_Y - 0.02), 0.022);

  if (shell <= core) {
    return vec2(shell, 1.0);
  }
  return vec2(core, 2.0);
}

// Fast distance-only query for normals, AO, shadows
float mapDist(vec3 p) {
  return mapSpecimen(p).x;
}

vec3 calcNormal(vec3 p) {
  const vec2 e = vec2(0.0018, -0.0018);
  return normalize(
    e.xyy * mapDist(p + e.xyy) +
    e.yyx * mapDist(p + e.yyx) +
    e.yxy * mapDist(p + e.yxy) +
    e.xxx * mapDist(p + e.xxx)
  );
}

float calcAO(vec3 p, vec3 n) {
  float occ = 0.0;
  float sca = 1.0;
  for (int i = 1; i <= 4; i++) {
    float h = 0.045 * float(i);
    float d = min(mapDist(p + n * h), p.y - FLOOR_Y + n.y * h);
    occ += (h - d) * sca;
    sca *= 0.62;
  }
  return clamp(1.0 - 2.3 * occ, 0.14, 1.0);
}

float calcSoftShadow(vec3 ro, vec3 rd, float maxT) {
  float res = 1.0;
  float t = 0.025;
  for (int i = 0; i < 16; i++) {
    vec3 p = ro + rd * t;
    float h = mapDist(p);
    if (h < 0.001) return 0.04;
    res = min(res, 7.5 * h / t);
    t += clamp(h, 0.025, 0.18);
    if (t > maxT) break;
  }
  return clamp(res, 0.04, 1.0);
}

// Ray-sphere bounding test for fast early-out
bool intersectBound(vec3 ro, vec3 rd, float rad, out float t0, out float t1) {
  float b = dot(ro, rd);
  float c = dot(ro, ro) - rad * rad;
  float h = b * b - c;
  if (h < 0.0) return false;
  h = sqrt(h);
  t0 = max(0.0, -b - h);
  t1 = -b + h;
  return t1 > 0.0;
}

// ---------------------------------------------------------------------------
// Photographic Studio HDRI with Real Negative-Fill Contrast Bands
// ---------------------------------------------------------------------------
vec3 sampleHDRI(vec3 R, float rough, int env) {
  float ry = R.y;
  float rx = R.x;
  float rz = R.z;
  float blur = 0.03 + rough * 0.68;

  // Base darkroom studio dome
  float skyGrad = smoothstep(-0.12, 0.85, ry);
  float gndBounce = smoothstep(0.02, -0.78, ry);
  vec3 dom;
  if (env == 1) {
    dom = mix(vec3(0.06, 0.032, 0.018), vec3(0.14, 0.08, 0.04), skyGrad);
    dom += gndBounce * vec3(0.05, 0.026, 0.014);
  } else if (env == 2) {
    dom = mix(vec3(0.07, 0.08, 0.09), vec3(0.24, 0.36, 0.56), skyGrad);
    dom += gndBounce * vec3(0.06, 0.055, 0.045);
  } else if (env == 3) {
    dom = mix(vec3(0.018, 0.02, 0.032), vec3(0.04, 0.05, 0.08), skyGrad);
    dom += gndBounce * vec3(0.025, 0.018, 0.02);
  } else {
    dom = mix(vec3(0.045, 0.042, 0.040), vec3(0.16, 0.155, 0.148), skyGrad);
    dom += gndBounce * vec3(0.048, 0.042, 0.036);
  }

  // CRITICAL: Negative-fill black flag band right across horizon for metallic depth
  float nfBandT = (ry + 0.04) / (0.16 + rough * 0.24);
  float nfBand = exp(-(nfBandT * nfBandT));
  dom *= (1.0 - nfBand * (0.86 - rough * 0.38));

  // Secondary vertical negative-fill flag slightly right-of-center
  float nfSideT = (rx - 0.14) / (0.28 + rough * 0.2);
  float nfSide = exp(-(nfSideT * nfSideT)) * smoothstep(-0.3, 0.5, rz);
  dom *= (1.0 - nfSide * (0.58 - rough * 0.28));

  // Soft overhead studio scrim diffuser
  float overhead =
    smoothstep(0.32 - blur, 0.68 + blur * 0.25, ry) *
    smoothstep(0.85 + blur * 0.2, 0.05, abs(rx + 0.16)) *
    smoothstep(-0.55, 0.35, rz);

  // Crisp tall vertical rim strip on right (carves metallic edge highlights)
  float stripRT = (atan(rx, max(rz, -0.35)) - 1.05) / (0.13 + blur * 0.65);
  float stripR =
    exp(-(stripRT * stripRT)) *
    smoothstep(-0.38 - blur * 0.3, 0.12, ry) *
    smoothstep(0.88 + blur * 0.2, 0.38, ry);

  // Curved soft key window on upper left
  vec3 winDir = normalize(vec3(-0.62, 0.44, 0.65));
  float winDot = dot(R, winDir);
  float winRect =
    smoothstep(0.68 - blur * 0.55, 0.88 + blur * 0.18, winDot) *
    smoothstep(-0.18, 0.12, ry);

  // Small crisp hot spot kicker on rear-left rim
  vec3 kickDir = normalize(vec3(-0.78, 0.52, -0.25));
  float kick = pow(max(0.0, dot(R, kickDir)), mix(28.0, 4.0, rough));

  // Energy conservation as roughness broadens reflections
  float energy = 1.0 / (1.0 + rough * rough * 3.8);

  if (env == 1) {
    dom += overhead * vec3(2.2, 1.55, 0.96) * energy;
    dom += winRect * vec3(4.1, 2.35, 1.05) * energy;
    dom += stripR * vec3(1.9, 2.15, 2.5) * energy; // cool contrast rim
    dom += kick * vec3(3.2, 1.7, 0.72) * energy;
  } else if (env == 2) {
    dom += overhead * vec3(2.5, 2.65, 2.9) * energy;
    dom += winRect * vec3(4.4, 4.2, 3.8) * energy;
    dom += stripR * vec3(2.2, 2.7, 3.5) * energy;
    dom += kick * vec3(2.8, 2.95, 3.1) * energy;
  } else if (env == 3) {
    dom += overhead * vec3(0.75, 0.72, 0.85) * energy;
    dom += winRect * vec3(4.2, 1.25, 0.45) * energy;
    dom += stripR * vec3(0.35, 2.95, 3.8) * energy;
    dom += kick * vec3(3.6, 1.8, 0.4) * energy;
  } else {
    dom += overhead * vec3(2.5, 2.42, 2.3) * energy;
    dom += winRect * vec3(3.9, 3.72, 3.45) * energy;
    dom += stripR * vec3(3.1, 3.25, 3.45) * energy;
    dom += kick * vec3(2.6, 2.45, 2.2) * energy;
  }

  return dom;
}

// ---------------------------------------------------------------------------
// Real Physical Thin-Film Iridescence (optical path difference at RGB nm)
// Produces smoked petrol-teal -> violet -> warm bronze, NOT a rainbow bullseye
// ---------------------------------------------------------------------------
vec3 evalThinFilm(float cosTheta, float strength, vec3 baseF0) {
  float nFilm = 1.54;
  float sinT2 = (1.0 - cosTheta * cosTheta) / (nFilm * nFilm);
  float cosT = sqrt(max(0.02, 1.0 - sinT2));
  // ~480nm optical film sweeps teal-cyan -> violet-magenta -> champagne gold across curvature
  float opd = 2.0 * nFilm * 480.0 * cosT;
  vec3 lambda = vec3(650.0, 520.0, 440.0);
  vec3 interference = 0.5 + 0.5 * cos(2.0 * PI * opd / lambda + 0.65);
  float mask = smoothstep(0.02, 0.9, 1.0 - cosTheta * 0.58) * strength;
  vec3 palette = mix(vec3(0.08, 0.58, 0.78), vec3(0.95, 0.34, 0.62), interference.r);
  palette = mix(palette, vec3(0.98, 0.78, 0.38), pow(interference.g, 1.4) * 0.65);
  return mix(baseF0, palette, mask * 0.78);
}

// AgX filmic tone mapping (matches site optics.ts aesthetic)
vec3 agxToneMap(vec3 color) {
  const mat3 inset = mat3(
    0.84247906, 0.04232824, 0.04237565,
    0.07843360, 0.87846864, 0.07843360,
    0.07922375, 0.07916613, 0.87914297
  );
  const mat3 outset = mat3(
    1.19687901, -0.05289685, -0.05297164,
    -0.09802088, 1.15190313, -0.09804345,
    -0.09902974, -0.09896118, 1.15107367
  );
  vec3 v = max(inset * color, vec3(1e-6));
  v = clamp((log2(v) + 12.47393) / 16.5, 0.0, 1.0);
  vec3 v2 = v * v;
  vec3 v4 = v2 * v2;
  v = 15.5 * v4 * v2 - 40.14 * v4 * v + 31.96 * v4 - 6.868 * v2 * v + 0.4298 * v2 + 0.1191 * v - 0.00232;
  v = max(outset * v, vec3(0.0));
  v = pow(clamp(v, 0.0, 1.0), vec3(2.2));
  // Subtle clean sRGB encoding
  return mix(v * 12.92, 1.055 * pow(v, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), v));
}

// ---------------------------------------------------------------------------
// Micro-surface tangent frame + procedural normals (lathe/flakes/weave/etc.)
// ---------------------------------------------------------------------------
void applyMicroTexture(
  vec3 p,
  inout vec3 N,
  inout vec3 albedo,
  inout float rough,
  inout float microAO,
  out vec3 T,
  out vec3 B
) {
  vec3 up = abs(N.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  T = normalize(cross(up, N));
  B = cross(N, T);
  microAO = 1.0;

  if (uMicro == 1) {
    // Precision CNC lathe micro-grooves + gentle patina roughness modulation (anti-moire)
    float lathe = sin(p.y * 135.0) * 0.015 + (noise3(p * 16.0) - 0.5) * 0.014;
    N = normalize(N + B * lathe);
    rough = clamp(rough + (noise3(p * 11.0 + 3.1) - 0.5) * 0.048, 0.06, 0.96);
  } else if (uMicro == 2) {
    // Automotive metallic paint flakes sitting beneath the clearcoat layer
    vec3 fp = floor(p * 135.0);
    float rnd = hash13(fp);
    vec2 jitter = vec2(hash13(fp + 17.3) - 0.5, hash13(fp + 41.7) - 0.5);
    float sparkle = smoothstep(0.62, 0.98, rnd);
    N = normalize(N + (T * jitter.x + B * jitter.y) * 0.16 * sparkle);
    albedo *= mix(0.92, 1.48, sparkle * 0.55);
  } else if (uMicro == 3) {
    // Deep crushed crimson twill velvet micro-normal + crevice AO
    float theta = atan(p.z, p.x);
    float uCoord = theta * 34.0 + p.y * 56.0;
    float vCoord = theta * 34.0 - p.y * 56.0;
    float warp = sin(uCoord) * sin(vCoord * 0.5 + 1.2);
    float weft = cos(vCoord) * cos(uCoord * 0.5);
    float fuzz = noise3(p * 42.0) - 0.5;
    N = normalize(N + T * (warp * 0.14 + fuzz * 0.10) + B * (weft * 0.14 + fuzz * 0.10));
    microAO = 0.68 + 0.32 * (0.5 + 0.5 * (warp + weft) * 0.5);
  } else if (uMicro == 4) {
    // Organic beeswax subtle surface undulation
    float und = (noise3(p * 8.5) - 0.5) * 0.055 + (noise3(p * 20.0) - 0.5) * 0.018;
    N = normalize(N + T * und + B * (noise3(p * 8.5 + 5.3) - 0.5) * 0.055);
  } else if (uMicro == 5) {
    // Smooth CNC brushed titanium micro-grooves aligned with tangent T (reduced moire)
    float brushed = sin(p.y * 175.0 + noise3(vec3(p.x * 12.0, p.y * 64.0, p.z * 12.0)) * 4.5);
    float micro = (hash12(vec2(floor(p.y * 150.0), floor(atan(p.z, p.x) * 10.0))) - 0.5);
    N = normalize(N + B * (brushed * 0.048 + micro * 0.036));
    rough = clamp(rough + brushed * 0.025, 0.08, 0.92);
  }
}

// ---------------------------------------------------------------------------
// Direct BRDF Evaluation (Anisotropic GGX + Clearcoat + Charlie Sheen + Wrap)
// ---------------------------------------------------------------------------
vec3 evalDirectLight(
  vec3 N,
  vec3 V,
  vec3 L,
  vec3 T,
  vec3 B,
  vec3 lightCol,
  vec3 albedo,
  vec3 f0,
  float metallic,
  float rough,
  float clearCoat,
  float ccRough,
  float sheen,
  float aniso,
  float sss
) {
  float rawNdotL = dot(N, L);
  float wrap = sss * 0.42;
  float NdotLWrap = max((rawNdotL + wrap) / (1.0 + wrap), 0.0);
  float NdotL = max(rawNdotL, 0.0);
  if (NdotLWrap <= 0.0) return vec3(0.0);
  float NdotV = max(dot(N, V), 1e-4);
  vec3 H = normalize(L + V);
  float NdotH = max(dot(N, H), 0.0);
  float VdotH = max(dot(V, H), 0.0);

  vec3 spec = vec3(0.0);
  vec3 coatTerm = vec3(0.0);
  vec3 sheenTerm = vec3(0.0);
  float f = pow(1.0 - VdotH, 5.0);
  vec3 F = f0 + (1.0 - f0) * f;

  if (NdotL > 0.0) {
    float alpha = max(0.0025, rough * rough);
    float a2 = alpha * alpha;
    float D;
    if (aniso > 0.02) {
      float aspect = sqrt(1.0 - 0.88 * aniso);
      float ax = max(0.004, alpha / aspect);
      float ay = max(0.004, alpha * aspect);
      float hx = dot(H, T) / ax;
      float hy = dot(H, B) / ay;
      float d = hx * hx + hy * hy + NdotH * NdotH;
      D = 1.0 / (PI * ax * ay * d * d + 1e-6);
    } else {
      float d = NdotH * NdotH * (a2 - 1.0) + 1.0;
      D = a2 / (PI * d * d + 1e-6);
    }
    D = min(D, 110.0);

    float k = (rough + 1.0) * (rough + 1.0) * 0.125;
    float G = (NdotL / (NdotL * (1.0 - k) + k)) * (NdotV / (NdotV * (1.0 - k) + k));
    spec = (D * G * F) / max(4.0 * NdotV * NdotL, 1e-4) * NdotL;

    // Charlie-like grazing cloth sheen tinted gently by fabric hue
    if (sheen > 0.01) {
      float invA = 1.0 / max(0.2, rough * rough);
      float sin2h = max(0.0, 1.0 - NdotH * NdotH);
      float dSheen = (2.0 + invA) * pow(sin2h, invA * 0.5) / (2.0 * PI);
      vec3 sheenCol = mix(vec3(1.0, 0.52, 0.58), albedo * 2.4, 0.55);
      sheenTerm = sheenCol * dSheen * 0.14 * sheen * NdotL;
    }

    // Dielectric Clearcoat second specular lobe (IOR 1.5 -> F0 = 0.04)
    if (clearCoat > 0.01) {
      float ca = max(0.002, ccRough * ccRough);
      float ca2 = ca * ca;
      float dcDenom = NdotH * NdotH * (ca2 - 1.0) + 1.0;
      float Dc = min(ca2 / (PI * dcDenom * dcDenom + 1e-6), 160.0);
      float Fc = 0.04 + 0.96 * f;
      coatTerm = vec3(Dc * 0.30 * Fc * clearCoat * NdotL);
      spec *= (1.0 - clearCoat * 0.32);
    }
  }

  vec3 kd = (1.0 - F) * (1.0 - metallic) * (1.0 - clearCoat * 0.42);
  vec3 diff = kd * albedo / PI * NdotLWrap;
  return (diff + spec + sheenTerm + coatTerm) * lightCol;
}

// Fast SDF subsurface thickness probe along view and light vectors
float sampleSubsurface(vec3 p, vec3 N, vec3 V, vec3 L) {
  float backLight = pow(clamp(dot(V, -L + N * 0.45), 0.0, 1.0), 2.4);
  float thick = 0.0;
  for (int i = 1; i <= 4; i++) {
    float stepD = 0.08 * float(i);
    thick += max(0.0, stepD - mapDist(p - N * stepD));
  }
  float thinness = exp(-thick * 1.9);
  float rim = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 2.2);
  return clamp((backLight * 0.85 + rim * 0.55) * (0.35 + 0.65 * thinness), 0.0, 1.4);
}

// ---------------------------------------------------------------------------
// Single ray shade pass — returns vec4(linearColor, coverage)
// ---------------------------------------------------------------------------
vec4 renderPixel(vec2 uv) {
  // Camera orbit — pulled back cleanly so full crown + grounded floor shadow show
  float yaw = radians(uCamYaw);
  float pitch = radians(uCamPitch);
  float dist = 3.55;
  vec3 ro = vec3(
    sin(yaw) * cos(pitch) * dist,
    sin(pitch) * dist + 0.02,
    cos(yaw) * cos(pitch) * dist
  );
  vec3 target = vec3(0.0, -0.06, 0.0);
  vec3 forward = normalize(target - ro);
  vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, forward);
  vec3 rd = normalize(forward * 1.92 + right * uv.x + up * uv.y);

  // Key light vector
  float az = radians(uAzimuth);
  float el = radians(clamp(uElevation, -30.0, 78.0));
  vec3 L1 = normalize(vec3(sin(az) * cos(el), sin(el), cos(az) * cos(el) * 0.9 + 0.25));
  vec3 L2 = normalize(vec3(0.82, 0.36, -0.22));
  vec3 L1Col = uEnv == 1
    ? vec3(3.4, 2.0, 0.98) * uKeyIntensity
    : uEnv == 3
      ? vec3(3.2, 1.15, 0.5) * uKeyIntensity
      : vec3(3.2, 3.06, 2.86) * uKeyIntensity;
  vec3 L2Col = uEnv == 3 ? vec3(0.45, 2.1, 2.6) : vec3(1.05, 1.18, 1.35);

  // Hit specimen via bounding-sphere pre-test + 64-step precise sphere trace
  float tSpec = 1e5;
  float matId = 0.0;
  float tb0, tb1;
  if (intersectBound(ro, rd, 1.08, tb0, tb1)) {
    float t = tb0;
    for (int i = 0; i < 64; i++) {
      vec3 p = ro + rd * t;
      vec2 hit = mapSpecimen(p);
      if (hit.x < 0.001) {
        tSpec = t;
        matId = hit.y;
        break;
      }
      t += max(hit.x * 0.85, 0.004);
      if (t > tb1) break;
    }
  }

  // Analytical floor plane intersection at FLOOR_Y
  float tFloor = rd.y < -0.0005 ? (FLOOR_Y - ro.y) / rd.y : 1e5;
  if (tFloor < 0.0) tFloor = 1e5;

  if (tSpec >= 1e5 && tFloor >= 1e5) {
    return vec4(0.0, 0.0, 0.0, 0.0);
  }

  // ---------------------- SHADE FLOOR ----------------------
  if (tFloor < tSpec) {
    vec3 fp = ro + rd * tFloor;
    float rFloor = length(fp.xz);
    vec3 fNorm = vec3(0.0, 1.0, 0.0);
    float ao = calcAO(fp, fNorm);
    float shadow = calcSoftShadow(fp + fNorm * 0.015, L1, 3.2);
    float contactDark = clamp((1.0 - shadow) * 0.72 + (1.0 - ao) * 0.92, 0.0, 1.0);
    float fade = smoothstep(1.65, 0.45, rFloor);
    // Transparent grounded cast shadow on darkroom stage (zero visible floor square seam!)
    return vec4(vec3(0.0), clamp(contactDark * fade * 0.88, 0.0, 0.88));
  }

  // ---------------------- SHADE SPECIMEN ----------------------
  vec3 p = ro + rd * tSpec;
  vec3 N = calcNormal(p);
  vec3 V = -rd;
  float ao = calcAO(p, N);
  float shadow = calcSoftShadow(p + N * 0.015, L1, 3.0);

  vec3 albedo;
  float metallic;
  float rough;
  float cc;
  float ccR;
  float sheen;
  float sss;
  float irid;
  float aniso;
  vec3 T = vec3(1.0, 0.0, 0.0);
  vec3 B = vec3(0.0, 1.0, 0.0);
  float microAO = 1.0;

  if (matId > 1.5) {
    // Sleek matte anodized carbon inner mandrel
    albedo = vec3(0.032, 0.030, 0.029);
    metallic = 0.72;
    rough = 0.50;
    cc = 0.0;
    ccR = 0.1;
    sheen = 0.0;
    sss = 0.0;
    irid = 0.0;
    aniso = 0.0;
    vec3 up = abs(N.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    T = normalize(cross(up, N));
    B = cross(N, T);
  } else {
    albedo = uBaseColor;
    metallic = uMetallic;
    rough = max(0.05, uRoughness);
    cc = uClearCoat;
    ccR = max(0.025, uClearCoatRough);
    sheen = uSheen;
    sss = uSubsurface;
    irid = uIridescence;
    aniso = uAnisotropy;
    applyMicroTexture(p, N, albedo, rough, microAO, T, B);
  }

  float NdotV = max(dot(N, V), 1e-3);
  vec3 f0Base = mix(vec3(0.04), albedo, metallic);
  vec3 f0 = irid > 0.01 ? evalThinFilm(NdotV, irid, f0Base) : f0Base;

  // Direct lights
  vec3 col = evalDirectLight(N, V, L1, T, B, L1Col * shadow, albedo, f0, metallic, rough, cc, ccR, sheen, aniso, sss);
  col += evalDirectLight(N, V, L2, T, B, L2Col * (0.45 + 0.55 * ao), albedo, f0, metallic, rough, cc, ccR, sheen, aniso, sss);

  // Environment IBL reflection (bent slightly along tangent for anisotropic brushed metal)
  vec3 R = reflect(rd, N);
  if (aniso > 0.05) {
    vec3 bentN = normalize(N - T * dot(T, V) * aniso * 0.34);
    R = reflect(rd, bentN);
  }
  vec3 envSpec = sampleHDRI(R, rough, uEnv);
  vec3 envDiff = sampleHDRI(N, 0.95, uEnv);

  float fGraz = pow(1.0 - NdotV, 5.0);
  vec3 Fenv = f0 + (max(vec3(1.0 - rough * 0.85), f0) - f0) * fGraz;

  // Split-sum style ambient occlusion & specular occlusion
  float specAO = clamp(pow(NdotV + ao, exp2(-16.0 * rough - 1.0)) - 1.0 + ao, 0.08, 1.0);
  col += envSpec * Fenv * specAO * (1.0 - cc * 0.25) * 1.24;
  col += albedo * (1.0 - metallic) * (1.0 - cc * 0.35) * envDiff * ao * microAO * 0.30;

  // Crisp Clearcoat IBL reflection (sells automotive sapphire lacquer immediately)
  if (cc > 0.01) {
    vec3 coatEnv = sampleHDRI(reflect(rd, N), ccR, uEnv);
    float Fc = 0.04 + 0.96 * fGraz;
    col += coatEnv * Fc * cc * specAO * 1.85;
  }

  // Deep crimson velvet grazing sheen ambient rim (tinted by fabric albedo, never dusty pink)
  if (sheen > 0.01) {
    float rimSheen = pow(1.0 - NdotV, 3.8);
    vec3 sCol = mix(vec3(1.0, 0.38, 0.44), albedo * 2.2, 0.58);
    col += sCol * rimSheen * sheen * 0.56 * (0.45 + 0.55 * ao) * microAO;
  }

  // Luminous beeswax subsurface scattering glow driven by real raymarched thickness
  if (sss > 0.01) {
    float tGlow = sampleSubsurface(p, N, V, L1);
    vec3 sssTint = mix(vec3(1.0, 0.36, 0.04), albedo * vec3(1.45, 0.72, 0.16), 0.32);
    col += sssTint * tGlow * sss * (1.55 + 0.65 * uKeyIntensity);
  }

  return vec4(col, 1.0);
}

void main() {
  vec2 baseUv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
  vec4 acc = vec4(0.0);

  if (uSamples >= 2) {
    float px = 1.0 / min(uRes.x, uRes.y);
    acc += renderPixel(baseUv + vec2(-0.28, -0.14) * px);
    acc += renderPixel(baseUv + vec2(0.28, 0.14) * px);
    acc *= 0.5;
  } else {
    acc = renderPixel(baseUv);
  }

  vec3 mapped = agxToneMap(acc.rgb * 1.22);
  // True alpha transparency: zero square canvas box seam over any CSS background!
  outColor = vec4(mapped, acc.a);
}
`;

type GlContextState = {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  prog: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation | null>;
};

let singleton: GlContextState | null | "failed" = null;

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function getGlState(): GlContextState | null {
  if (singleton === "failed") return null;
  if (singleton) return singleton;

  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", {
      antialias: false,
      alpha: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    if (!gl) {
      singleton = "failed";
      return null;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      singleton = "failed";
      return null;
    }

    const prog = gl.createProgram();
    if (!prog) {
      singleton = "failed";
      return null;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      singleton = "failed";
      return null;
    }

    const names = [
      "uRes",
      "uBaseColor",
      "uMetallic",
      "uRoughness",
      "uClearCoat",
      "uClearCoatRough",
      "uSheen",
      "uSubsurface",
      "uIridescence",
      "uAnisotropy",
      "uKeyIntensity",
      "uAzimuth",
      "uElevation",
      "uCamYaw",
      "uCamPitch",
      "uEnv",
      "uShape",
      "uMicro",
      "uSamples",
      "uBgColor",
    ];
    const uniforms: Record<string, WebGLUniformLocation | null> = {};
    for (const n of names) {
      uniforms[n] = gl.getUniformLocation(prog, n);
    }

    singleton = { canvas, gl, prog, uniforms };
    return singleton;
  } catch {
    singleton = "failed";
    return null;
  }
}

function hexToLin(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const num = parseInt(clean.length === 6 ? clean : "c87849", 16);
  return [
    srgbToLinear(((num >> 16) & 255) / 255),
    srgbToLinear(((num >> 8) & 255) / 255),
    srgbToLinear((num & 255) / 255),
  ];
}

export function renderPbrSpecimen(
  targetCanvas: HTMLCanvasElement,
  params: MaterialParams,
  options: RenderOptions,
): boolean {
  const size = Math.max(64, Math.round(options.size));
  if (targetCanvas.width !== size || targetCanvas.height !== size) {
    targetCanvas.width = size;
    targetCanvas.height = size;
  }

  const state = getGlState();
  if (!state) {
    renderGgxSphere(targetCanvas, params, size);
    return false;
  }

  const { canvas: glCanvas, gl, prog, uniforms } = state;
  if (glCanvas.width !== size || glCanvas.height !== size) {
    glCanvas.width = size;
    glCanvas.height = size;
  }

  gl.viewport(0, 0, size, size);
  gl.useProgram(prog);

  const [r, g, b] = hexToLin(params.baseColor);
  const bg = options.background ?? [0.047, 0.043, 0.039];

  gl.uniform2f(uniforms.uRes, size, size);
  gl.uniform3f(uniforms.uBaseColor, r, g, b);
  gl.uniform1f(uniforms.uMetallic, params.metallic);
  gl.uniform1f(uniforms.uRoughness, params.roughness);
  gl.uniform1f(uniforms.uClearCoat, params.clearCoat);
  gl.uniform1f(uniforms.uClearCoatRough, params.clearCoatRoughness);
  gl.uniform1f(uniforms.uSheen, params.sheen);
  gl.uniform1f(uniforms.uSubsurface, params.subsurface);
  gl.uniform1f(uniforms.uIridescence, params.iridescence);
  gl.uniform1f(uniforms.uAnisotropy, params.anisotropy);
  gl.uniform1f(uniforms.uKeyIntensity, params.keyIntensity);
  gl.uniform1f(uniforms.uAzimuth, params.lightAzimuth);
  gl.uniform1f(uniforms.uElevation, params.lightElevation);
  gl.uniform1f(uniforms.uCamYaw, options.camYaw ?? 20);
  gl.uniform1f(uniforms.uCamPitch, options.camPitch ?? 15);
  gl.uniform1i(uniforms.uEnv, ENV_INDEX[params.env] ?? 0);
  gl.uniform1i(uniforms.uShape, SHAPE_INDEX[options.shape] ?? 0);
  gl.uniform1i(uniforms.uMicro, MICRO_INDEX[params.microTexture] ?? 0);
  gl.uniform1i(uniforms.uSamples, options.samples ?? 1);
  gl.uniform3f(uniforms.uBgColor, bg[0], bg[1], bg[2]);

  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  const ctx = targetCanvas.getContext("2d");
  if (!ctx) return false;
  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(glCanvas, 0, 0, size, size);
  return true;
}
