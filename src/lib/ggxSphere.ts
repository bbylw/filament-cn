/**
 * Shared material types and improved CPU fallback renderer (used only when WebGL 2
 * is unavailable). Primary rendering uses the real-time WebGL 2 raymarched 3D PBR
 * shaderball studio in ./pbrShaderball.ts.
 */

import { clamp, kelvinToHex, srgbToLinear } from "./optics";

export { kelvinToHex };

export type EnvPreset = "studio" | "tungsten" | "daylight" | "neon";
export type SpecimenShape = "shaderball" | "sphere" | "torus";
export type MicroTextureId = "none" | "lathe" | "flakes" | "weave" | "organic" | "brushed";

export type MaterialParams = {
  baseColor: string; // sRGB hex
  metallic: number;
  roughness: number;
  clearCoat: number;
  clearCoatRoughness: number;
  sheen: number;
  subsurface: number;
  iridescence: number;
  anisotropy: number;
  microTexture: MicroTextureId;
  env: EnvPreset;
  keyIntensity: number;
  lightAzimuth: number; // degrees (-180..180)
  lightElevation: number; // degrees (-35..75)
};

export const ENV_LABELS: Record<EnvPreset, { label: string; desc: string }> = {
  studio: { label: "中性影棚", desc: "柔光天幕 · 负补光黑旗" },
  tungsten: { label: "钨丝暗房", desc: "2800K 暖条光 · 冷暗轮廓" },
  daylight: { label: "晴朗户外", desc: "D65 天穹 · 地平线明暗带" },
  neon: { label: "霓虹街景", desc: "琥珀与青蓝高对比双条光" },
};

function hexToLinear(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const num = parseInt(clean.length === 6 ? clean : "c87849", 16);
  return [
    srgbToLinear(((num >> 16) & 255) / 255),
    srgbToLinear(((num >> 8) & 255) / 255),
    srgbToLinear((num & 255) / 255),
  ];
}

function linearToSrgbByte(c: number): number {
  const v = clamp(c, 0, 1);
  const s = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  return Math.round(s * 255);
}

function agxCurve(x: number): number {
  const v = clamp((Math.log2(Math.max(x, 1e-6)) + 10.5) / 14.5, 0, 1);
  const s = v * v * (3 - 2 * v);
  return clamp(Math.pow(s, 1.45), 0, 1);
}

type Vec3 = [number, number, number];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (v: Vec3): Vec3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * Improved studio HDRI dome with dark negative-fill bands and soft feathered strip lights.
 */
function sampleStudioFallback(R: Vec3, rough: number, env: EnvPreset): Vec3 {
  const ry = R[1];
  const rx = R[0];
  const blur = 0.08 + rough * 0.65;

  // Base darkroom studio dome with strong dark horizon contrast band (negative fill)
  const horizonDark = Math.exp(-Math.pow((ry + 0.06) / (0.2 + rough * 0.25), 2));
  const skyLift = smoothstep(-0.15, 0.9, ry);
  const groundBounce = smoothstep(0.05, -0.75, ry);

  let r = 0.02 + skyLift * 0.14 + groundBounce * 0.07;
  let g = 0.02 + skyLift * 0.13 + groundBounce * 0.06;
  let b = 0.02 + skyLift * 0.12 + groundBounce * 0.05;

  if (env === "tungsten") {
    r = 0.025 + skyLift * 0.15 + groundBounce * 0.08;
    g = 0.018 + skyLift * 0.09 + groundBounce * 0.04;
    b = 0.014 + skyLift * 0.05 + groundBounce * 0.025;
  } else if (env === "daylight") {
    r = 0.03 + skyLift * 0.2 + groundBounce * 0.08;
    g = 0.04 + skyLift * 0.27 + groundBounce * 0.08;
    b = 0.05 + skyLift * 0.42 + groundBounce * 0.07;
  } else if (env === "neon") {
    r = 0.02 + skyLift * 0.07;
    g = 0.018 + skyLift * 0.06;
    b = 0.028 + skyLift * 0.09;
  }

  // Apply strong negative fill flag band near horizon
  const nf = 1 - horizonDark * (0.82 - rough * 0.35);
  r *= nf;
  g *= nf;
  b *= nf;

  // Soft curved overhead scrim + vertical rim strip
  const scrim =
    smoothstep(0.18 - blur, 0.58 + blur * 0.35, ry) * smoothstep(0.95, 0.15, Math.abs(rx + 0.18));
  const rimStrip =
    smoothstep(0.45 - blur * 0.5, 0.72 + blur * 0.2, rx) *
    smoothstep(-0.35, 0.15, ry) *
    smoothstep(0.95, 0.35, ry);
  const sideKey =
    smoothstep(-0.18 + blur * 0.4, -0.58 - blur * 0.2, rx) *
    smoothstep(-0.2, 0.28, ry) *
    smoothstep(0.85, 0.3, ry);
  const energy = 1 / (1 + rough * rough * 4.2);

  if (env === "neon") {
    r += sideKey * 3.8 * energy + rimStrip * 0.4 * energy + scrim * 0.9 * energy;
    g += sideKey * 1.15 * energy + rimStrip * 2.9 * energy + scrim * 0.75 * energy;
    b += sideKey * 0.45 * energy + rimStrip * 3.6 * energy + scrim * 0.85 * energy;
  } else if (env === "tungsten") {
    r += sideKey * 3.6 * energy + rimStrip * 2.4 * energy + scrim * 2.0 * energy;
    g += sideKey * 2.0 * energy + rimStrip * 2.0 * energy + scrim * 1.5 * energy;
    b += sideKey * 0.95 * energy + rimStrip * 2.1 * energy + scrim * 1.0 * energy;
  } else {
    r += sideKey * 2.8 * energy + rimStrip * 3.2 * energy + scrim * 2.2 * energy;
    g += sideKey * 2.7 * energy + rimStrip * 3.2 * energy + scrim * 2.15 * energy;
    b += sideKey * 2.5 * energy + rimStrip * 3.4 * energy + scrim * 2.1 * energy;
  }

  return [r, g, b];
}

/**
 * Physical thin-film interference approximation over RGB wavelengths (650, 510, 475 nm).
 */
function thinFilmF0(cosTheta: number, strength: number, baseF0: Vec3): Vec3 {
  const nFilm = 1.48;
  const sinT2 = (1 - cosTheta * cosTheta) / (nFilm * nFilm);
  const cosT = Math.sqrt(Math.max(0.01, 1 - sinT2));
  const opd = 2 * nFilm * 380 * cosT;
  const irR = 0.5 + 0.5 * Math.cos((2 * Math.PI * opd) / 650 + 0.4);
  const irG = 0.5 + 0.5 * Math.cos((2 * Math.PI * opd) / 510 + 0.4);
  const irB = 0.5 + 0.5 * Math.cos((2 * Math.PI * opd) / 475 + 0.4);
  const edgeMask = smoothstep(0.15, 0.95, 1 - cosTheta * 0.85) * strength;
  return [
    baseF0[0] * (1 - edgeMask * 0.65) + (0.22 + 0.68 * irR) * edgeMask * 0.65,
    baseF0[1] * (1 - edgeMask * 0.65) + (0.22 + 0.68 * irG) * edgeMask * 0.65,
    baseF0[2] * (1 - edgeMask * 0.65) + (0.22 + 0.68 * irB) * edgeMask * 0.65,
  ];
}

export function renderGgxSphere(canvas: HTMLCanvasElement, params: MaterialParams, size = 340) {
  if (canvas.width !== size || canvas.height !== size) {
    canvas.width = size;
    canvas.height = size;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const base = hexToLinear(params.baseColor);
  const metallic = params.metallic;
  const rough = Math.max(0.05, params.roughness);
  const alpha = rough * rough;
  const a2 = Math.max(0.002, alpha * alpha);
  const aniso = clamp(params.anisotropy, 0, 0.88);
  const ax = Math.max(0.004, alpha / (1 - aniso * 0.8));
  const ay = Math.max(0.004, alpha * (1 - aniso * 0.8));

  const az = (params.lightAzimuth * Math.PI) / 180;
  const el = (clamp(params.lightElevation, -45, 78) * Math.PI) / 180;
  const L1 = norm([
    Math.sin(az) * Math.cos(el),
    Math.sin(el),
    Math.cos(az) * Math.cos(el) * 0.9 + 0.25,
  ]);
  const V: Vec3 = [0, 0, 1];
  const f0Base: Vec3 = [
    base[0] * metallic + 0.04 * (1 - metallic),
    base[1] * metallic + 0.04 * (1 - metallic),
    base[2] * metallic + 0.04 * (1 - metallic),
  ];

  const radius = 0.72;
  for (let y = 0; y < size; y++) {
    const ny0 = ((y + 0.5) / size) * 2 - 1;
    const py = -ny0 / radius;
    for (let x = 0; x < size; x++) {
      const nx0 = ((x + 0.5) / size) * 2 - 1;
      const px = nx0 / radius;
      const r2 = px * px + py * py;
      const idx = (y * size + x) * 4;

      if (r2 > 1.03) {
        // Subtle contact shadow underneath fallback sphere
        const sx = nx0 / 0.62;
        const sy = (ny0 - 0.72) / 0.14;
        const sd = sx * sx + sy * sy;
        const sh = Math.exp(-sd * 2.1) * 0.55;
        data[idx] = 0;
        data[idx + 1] = 0;
        data[idx + 2] = 0;
        data[idx + 3] = Math.round(clamp(sh, 0, 1) * 255);
        continue;
      }

      const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, r2)));
      const N: Vec3 = [px, py, nz];
      const NdotV = Math.max(nz, 1e-3);
      const NdotL = Math.max(0, dot(N, L1));
      const H = norm([L1[0] + V[0], L1[1] + V[1], L1[2] + V[2]]);
      const NdotH = Math.max(0, dot(N, H));

      const f0 = params.iridescence > 0.01 ? thinFilmF0(NdotV, params.iridescence, f0Base) : f0Base;

      let D = a2 / (Math.PI * Math.pow(NdotH * NdotH * (a2 - 1) + 1, 2) + 1e-6);
      if (aniso > 0.02) {
        const T = norm(cross(N, [0, 1, 0]));
        const B = cross(N, T);
        const hx = dot(H, T);
        const hy = dot(H, B);
        const denom = (hx * hx) / (ax * ax) + (hy * hy) / (ay * ay) + NdotH * NdotH;
        D = 1 / (Math.PI * ax * ay * denom * denom + 1e-6);
      }
      D = Math.min(D, 90);
      const g1 = (t: number) => (2 * t) / (t + Math.sqrt(a2 + (1 - a2) * t * t));
      const G = g1(NdotL) * g1(NdotV);
      const f5 = Math.pow(1 - NdotV, 5);
      const specK = ((D * G * NdotL) / (4 * NdotV)) * 0.65 * params.keyIntensity;

      const R: Vec3 = [2 * nz * N[0], 2 * nz * N[1], 2 * nz * nz - 1];
      const envCol = sampleStudioFallback(R, rough, params.env);
      const coatCol =
        params.clearCoat > 0.01
          ? sampleStudioFallback(R, params.clearCoatRoughness, params.env)
          : [0, 0, 0];
      const coatK = params.clearCoat * (0.04 + 0.96 * f5) * 1.1;

      const diffBase = (1 - metallic) * (1 - params.clearCoat * 0.35);
      const wrap = params.subsurface * 0.5;
      const nLw = Math.max(0, (dot(N, L1) + wrap) / (1 + wrap));
      const sss = params.subsurface * Math.pow(1 - NdotV, 2.5) * 0.55;
      const sheenK = params.sheen * Math.pow(1 - NdotV, 4.2) * 0.9;

      const fr0 = f0[0] + (1 - f0[0]) * f5;
      const fr1 = f0[1] + (1 - f0[1]) * f5;
      const fr2 = f0[2] + (1 - f0[2]) * f5;

      const tr =
        base[0] * diffBase * (0.08 + nLw * 0.85 * params.keyIntensity) +
        specK * fr0 +
        envCol[0] * fr0 * (0.85 - params.clearCoat * 0.25) +
        coatCol[0] * coatK +
        sss * 1.25 +
        (base[0] * 0.7 + 0.3) * sheenK;
      const tg =
        base[1] * diffBase * (0.08 + nLw * 0.85 * params.keyIntensity) +
        specK * fr1 +
        envCol[1] * fr1 * (0.85 - params.clearCoat * 0.25) +
        coatCol[1] * coatK +
        sss * 0.38 +
        (base[1] * 0.7 + 0.3) * sheenK;
      const tb =
        base[2] * diffBase * (0.08 + nLw * 0.85 * params.keyIntensity) +
        specK * fr2 +
        envCol[2] * fr2 * (0.85 - params.clearCoat * 0.25) +
        coatCol[2] * coatK +
        sss * 0.08 +
        (base[2] * 0.7 + 0.3) * sheenK;

      const alphaEdge = clamp((1 - Math.sqrt(r2)) * size * radius * 0.9, 0, 1);
      data[idx] = linearToSrgbByte(agxCurve(tr));
      data[idx + 1] = linearToSrgbByte(agxCurve(tg));
      data[idx + 2] = linearToSrgbByte(agxCurve(tb));
      data[idx + 3] = Math.round(alphaEdge * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
}
