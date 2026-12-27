/**
 * Analytic Cook-Torrance GGX sphere renderer on CPU (ImageData).
 * Evaluates microfacet D/G/F terms, Fresnel, prefiltered-approximated studio
 * softbox reflections, clearcoat, Charlie-like sheen, subsurface wrap,
 * anisotropy and thin-film iridescence — then tone maps with ACES.
 */

import { clamp, kelvinToHex, srgbToLinear } from "./optics";

export { kelvinToHex };

export type EnvPreset = "studio" | "tungsten" | "daylight" | "neon";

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
  env: EnvPreset;
  keyIntensity: number;
  lightAzimuth: number; // degrees (-180..180)
  lightElevation: number; // degrees (-35..75)
};

export const ENV_LABELS: Record<EnvPreset, { label: string; desc: string }> = {
  studio: { label: "中性影棚", desc: "三盏柔光箱 · 5500K 标准显色" },
  tungsten: { label: "钨丝暗房", desc: "2800K 暖主光 · 冷色轮廓补光" },
  daylight: { label: "晴朗户外", desc: "6500K D65 日光 · 蓝天漫射环境" },
  neon: { label: "霓虹街景", desc: "暖洋红与青蓝高对比双色光源" },
};

function hexToLinear(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const num = parseInt(clean.length === 6 ? clean : "d48152", 16);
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

function aces(x: number): number {
  const v = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  return clamp(v, 0, 1);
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

type Softbox = {
  c: Vec3;
  u: Vec3;
  v: Vec3;
  hu: number;
  hv: number;
  intensity: number;
  color: Vec3;
};

function makeBox(c: Vec3, hu: number, hv: number, intensity: number, color: Vec3): Softbox {
  const cn = norm(c);
  const u = norm(cross(cn, [0, 1, 0]));
  const v = cross(cn, u);
  return { c: cn, u, v, hu, hv, intensity, color };
}

type EnvConfig = {
  boxes: Softbox[];
  sky: Vec3;
  horizon: Vec3;
  ground: Vec3;
  ambient: number;
  light1Color: Vec3;
  light2Color: Vec3;
};

function envConfig(env: EnvPreset): EnvConfig {
  switch (env) {
    case "tungsten":
      return {
        boxes: [
          makeBox([-0.6, 0.55, 0.7], 0.3, 0.22, 5.5, [1, 0.64, 0.3]),
          makeBox([0.88, 0.3, 0.3], 0.08, 0.5, 3.8, [0.85, 0.68, 0.52]),
          makeBox([0, 0.95, -0.2], 0.4, 0.16, 2.4, [1, 0.78, 0.52]),
        ],
        sky: [0.24, 0.13, 0.07],
        horizon: [0.36, 0.19, 0.1],
        ground: [0.13, 0.07, 0.04],
        ambient: 0.14,
        light1Color: [1, 0.6, 0.28],
        light2Color: [0.95, 0.72, 0.48],
      };
    case "daylight":
      return {
        boxes: [
          makeBox([-0.5, 0.72, 0.6], 0.36, 0.28, 6.5, [1, 0.97, 0.9]),
          makeBox([0.86, 0.32, 0.35], 0.14, 0.5, 4.5, [0.8, 0.92, 1]),
          makeBox([0, 0.98, -0.1], 0.7, 0.25, 3.4, [0.85, 0.94, 1]),
        ],
        sky: [0.32, 0.56, 0.95],
        horizon: [0.72, 0.82, 0.92],
        ground: [0.2, 0.22, 0.18],
        ambient: 0.3,
        light1Color: [1, 0.96, 0.88],
        light2Color: [0.62, 0.8, 1],
      };
    case "neon":
      return {
        boxes: [
          makeBox([-0.75, 0.45, 0.6], 0.24, 0.42, 7.2, [1, 0.32, 0.18]),
          makeBox([0.85, 0.35, 0.5], 0.16, 0.5, 7.0, [0.16, 0.88, 0.96]),
          makeBox([0, 0.95, 0.2], 0.4, 0.12, 2.2, [1, 0.76, 0.36]),
        ],
        sky: [0.06, 0.08, 0.12],
        horizon: [0.22, 0.11, 0.09],
        ground: [0.02, 0.02, 0.03],
        ambient: 0.08,
        light1Color: [1, 0.34, 0.18],
        light2Color: [0.18, 0.9, 1],
      };
    default:
      return {
        boxes: [
          makeBox([-0.55, 0.62, 0.72], 0.34, 0.25, 6.2, [1, 0.95, 0.88]),
          makeBox([0.88, 0.24, 0.48], 0.09, 0.5, 7.2, [0.88, 0.93, 1]),
          makeBox([0.05, 0.95, -0.28], 0.55, 0.16, 3.6, [1, 0.99, 0.97]),
        ],
        sky: [0.2, 0.21, 0.23],
        horizon: [0.42, 0.39, 0.35],
        ground: [0.15, 0.12, 0.1],
        ambient: 0.17,
        light1Color: [1, 0.96, 0.9],
        light2Color: [0.76, 0.88, 1],
      };
  }
}

function sampleSoftbox(R: Vec3, box: Softbox, roughness: number): number {
  const z = dot(R, box.c);
  if (z <= 0.08) return 0;
  const x = Math.abs(dot(R, box.u) / z);
  const y = Math.abs(dot(R, box.v) / z);
  const blur = 0.03 + roughness * 0.95;
  const cx = smoothstep(box.hu + blur, Math.max(0, box.hu - blur * 0.55), x);
  const cy = smoothstep(box.hv + blur, Math.max(0, box.hv - blur * 0.55), y);
  const energy = 1 / (1 + roughness * roughness * 3.4);
  return cx * cy * box.intensity * energy;
}

function sampleEnv(R: Vec3, roughness: number, cfg: EnvConfig): Vec3 {
  const ry = R[1];
  const t = clamp((ry + 0.35) / 1.1, 0, 1);
  let r = cfg.ground[0] + (cfg.sky[0] - cfg.ground[0]) * t;
  let g = cfg.ground[1] + (cfg.sky[1] - cfg.ground[1]) * t;
  let b = cfg.ground[2] + (cfg.sky[2] - cfg.ground[2]) * t;
  const band = Math.exp(-Math.pow(ry * 4.2, 2)) * (0.7 - roughness * 0.35);
  r += cfg.horizon[0] * band;
  g += cfg.horizon[1] * band;
  b += cfg.horizon[2] * band;
  for (const box of cfg.boxes) {
    const k = sampleSoftbox(R, box, roughness);
    r += box.color[0] * k;
    g += box.color[1] * k;
    b += box.color[2] * k;
  }
  return [r, g, b];
}

function iridescenceF0(cosTheta: number, strength: number): Vec3 {
  const phase = 0.35 + 2.4 * (1 - cosTheta);
  const wave = (shift: number) => 0.55 + 0.45 * Math.cos(6.283185 * (phase + shift));
  return [
    wave(0) * strength + 0.04 * (1 - strength),
    wave(0.33) * strength + 0.04 * (1 - strength),
    wave(0.67) * strength + 0.04 * (1 - strength),
  ];
}

function keyScale(x: number) {
  return x * 0.26;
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
  const cfg = envConfig(params.env);
  const metallic = params.metallic;
  const rough = Math.max(0.045, params.roughness);
  const alpha = rough * rough;
  const aniso = clamp(params.anisotropy, 0, 0.85);

  // Spherical key light direction from azimuth & elevation
  const az = (params.lightAzimuth * Math.PI) / 180;
  const el = (clamp(params.lightElevation, -45, 78) * Math.PI) / 180;
  const cosEl = Math.cos(el);
  const L1 = norm([Math.sin(az) * cosEl, Math.sin(el), Math.cos(az) * cosEl * 0.9 + 0.28]);
  const L2 = norm([0.78, 0.38, 0.3]);
  const V: Vec3 = [0, 0, 1];
  const keyStrength = 3.5 * params.keyIntensity;

  const f0Base: Vec3 = [
    base[0] * metallic + 0.04 * (1 - metallic),
    base[1] * metallic + 0.04 * (1 - metallic),
    base[2] * metallic + 0.04 * (1 - metallic),
  ];

  const ccAlpha = Math.max(0.002, params.clearCoatRoughness * params.clearCoatRoughness);
  const ccA2 = ccAlpha * ccAlpha;
  const a2 = Math.max(0.0015, alpha * alpha);
  const ax = Math.max(0.003, alpha / (1 - aniso * 0.82));
  const ay = Math.max(0.003, alpha * (1 - aniso * 0.82));

  const evalLight = (N: Vec3, L: Vec3, lightColor: Vec3, f0: Vec3, out: Vec3) => {
    const NdotL = Math.max(0, dot(N, L));
    if (NdotL <= 0) return;
    const NdotV = Math.max(N[2], 1e-4);
    const H = norm([L[0] + V[0], L[1] + V[1], L[2] + V[2]]);
    const NdotH = Math.max(0, dot(N, H));
    const VdotH = Math.max(0, dot(V, H));

    let D: number;
    if (aniso > 0.01) {
      const up: Vec3 = Math.abs(N[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0];
      const T = norm(cross(N, up));
      const B = cross(N, T);
      const hx = dot(H, T);
      const hy = dot(H, B);
      const denom = (hx * hx) / (ax * ax) + (hy * hy) / (ay * ay) + NdotH * NdotH;
      D = 1 / (Math.PI * ax * ay * denom * denom + 1e-6);
    } else {
      D = a2 / (Math.PI * Math.pow(NdotH * NdotH * (a2 - 1) + 1, 2) + 1e-6);
    }
    D = Math.min(D, 120);

    const g1 = (x: number) => (2 * x) / (x + Math.sqrt(a2 + (1 - a2) * x * x));
    const G = g1(NdotL) * g1(NdotV);

    const fres = 1 - VdotH;
    const f2 = fres * fres;
    const f5 = f2 * f2 * fres;
    const fr0 = f0[0] + (1 - f0[0]) * f5;
    const fr1 = f0[1] + (1 - f0[1]) * f5;
    const fr2 = f0[2] + (1 - f0[2]) * f5;

    const scale = ((D * G * NdotL) / (4 * NdotV)) * keyScale(L === L1 ? keyStrength : 2.1);
    out[0] += lightColor[0] * fr0 * scale;
    out[1] += lightColor[1] * fr1 * scale;
    out[2] += lightColor[2] * fr2 * scale;

    if (params.clearCoat > 0.001) {
      const Fc = 0.04 + 0.96 * f5;
      const Dc = ccA2 / (Math.PI * Math.pow(NdotH * NdotH * (ccA2 - 1) + 1, 2) + 1e-6);
      const g1c = (x: number) => (2 * x) / (x + Math.sqrt(ccA2 + (1 - ccA2) * x * x));
      const scaleC =
        ((Dc * g1c(NdotL) * g1c(NdotV) * NdotL * params.clearCoat) / (4 * NdotV)) *
        keyScale(L === L1 ? keyStrength : 2.1) *
        Fc;
      out[0] += lightColor[0] * scaleC;
      out[1] += lightColor[1] * scaleC;
      out[2] += lightColor[2] * scaleC;
    }
  };

  const specOut: Vec3 = [0, 0, 0];
  const radius = 0.89;

  for (let y = 0; y < size; y++) {
    const ny0 = ((y + 0.5) / size) * 2 - 1;
    const py = -ny0 / radius;
    for (let x = 0; x < size; x++) {
      const nx0 = ((x + 0.5) / size) * 2 - 1;
      const px = nx0 / radius;
      const r2 = px * px + py * py;
      const idx = (y * size + x) * 4;
      if (r2 > 1.04) {
        data[idx + 3] = 0;
        continue;
      }
      const clampedR2 = Math.min(1, r2);
      const nz = Math.sqrt(1 - clampedR2);
      const N: Vec3 = [px, py, nz];
      const NdotV = Math.max(nz, 1e-3);

      const irid = params.iridescence;
      const f0: Vec3 =
        irid > 0.001
          ? (() => {
              const film = iridescenceF0(NdotV, irid);
              const mixBase = 0.35 * metallic;
              return [
                film[0] * (0.65 + mixBase) + f0Base[0] * (0.35 - mixBase * 0.3),
                film[1] * (0.65 + mixBase) + f0Base[1] * (0.35 - mixBase * 0.3),
                film[2] * (0.65 + mixBase) + f0Base[2] * (0.35 - mixBase * 0.3),
              ];
            })()
          : f0Base;

      const coatAtten = 1 - params.clearCoat * 0.32;
      specOut[0] = specOut[1] = specOut[2] = 0;
      evalLight(N, L1, cfg.light1Color, f0, specOut);
      evalLight(N, L2, cfg.light2Color, f0, specOut);

      const wrap = params.subsurface * 0.55;
      const nL1 = Math.max(0, (dot(N, L1) + wrap) / (1 + wrap));
      const nL2 = Math.max(0, (dot(N, L2) + wrap * 0.5) / (1 + wrap * 0.5));
      const diffBase = (1 - metallic) * (1 - params.clearCoat * 0.45) * (1 - irid * 0.45);
      const diffK1 = nL1 * keyStrength * 0.25;
      const diffK2 = nL2 * 0.95;
      const diffR =
        base[0] * diffBase * (cfg.light1Color[0] * diffK1 + cfg.light2Color[0] * diffK2);
      const diffG =
        base[1] * diffBase * (cfg.light1Color[1] * diffK1 + cfg.light2Color[1] * diffK2);
      const diffB =
        base[2] * diffBase * (cfg.light1Color[2] * diffK1 + cfg.light2Color[2] * diffK2);

      const backDot = Math.max(
        0,
        (1 - NdotV) * 0.85 + Math.max(0, -N[0] * L1[0] - N[1] * L1[1]) * 0.45,
      );
      const sssGlow = params.subsurface * Math.pow(backDot, 2.3) * 0.48;
      const sssR = sssGlow * 1.48;
      const sssG = sssGlow * 0.36;
      const sssB = sssGlow * 0.06;

      const R: Vec3 = [2 * nz * N[0], 2 * nz * N[1], 2 * nz * nz - 1];
      const fres = 1 - NdotV;
      const f2 = fres * fres;
      const f5 = f2 * f2 * fres;
      const maxF = Math.max(f0[0], 1 - rough * 0.85);
      const Fe0 = f0[0] + (Math.min(1, maxF) - f0[0]) * f5;
      const Fe1 = f0[1] + (Math.min(1, maxF) - f0[1]) * f5;
      const Fe2 = f0[2] + (Math.min(1, maxF) - f0[2]) * f5;

      const envBase = sampleEnv(R, rough, cfg);
      const coatScale = params.clearCoat * (0.04 + 0.96 * f5) * 1.25;
      const envCoat =
        params.clearCoat > 0.001 ? sampleEnv(R, params.clearCoatRoughness, cfg) : [0, 0, 0];

      const sheenPow = Math.pow(1 - NdotV, 4.6);
      const sheenK = params.sheen * sheenPow * 1.2;
      const sheenColor: Vec3 = [
        Math.min(1, Math.sqrt(base[0]) * 1.35 + 0.06),
        Math.min(1, Math.sqrt(base[1]) * 1.35 + 0.06),
        Math.min(1, Math.sqrt(base[2]) * 1.35 + 0.06),
      ];

      const fillRefl = sampleEnv(
        [N[0] * 0.35, N[1] * 0.2 - 0.15, N[2]],
        Math.min(1, rough + 0.4),
        cfg,
      );
      const metalFill = metallic * (1 - params.clearCoat * 0.2) * 0.64;

      const ambient = cfg.ambient * 1.5;
      const totalR =
        base[0] * fillRefl[0] * metalFill +
        specOut[0] * coatAtten +
        diffR +
        sssR +
        envBase[0] * Fe0 * (1 - params.clearCoat * 0.25) +
        envCoat[0] * coatScale +
        base[0] * f0[0] * ambient * 2.2 * (1 - metallic * 0.5) +
        sheenColor[0] * sheenK;
      const totalG =
        base[1] * fillRefl[1] * metalFill +
        specOut[1] * coatAtten +
        diffG +
        sssG +
        envBase[1] * Fe1 * (1 - params.clearCoat * 0.25) +
        envCoat[1] * coatScale +
        base[1] * f0[1] * ambient * 2.2 * (1 - metallic * 0.5) +
        sheenColor[1] * sheenK;
      const totalB =
        base[2] * fillRefl[2] * metalFill +
        specOut[2] * coatAtten +
        diffB +
        sssB +
        envBase[2] * Fe2 * (1 - params.clearCoat * 0.25) +
        envCoat[2] * coatScale +
        base[2] * f0[2] * ambient * 2.2 * (1 - metallic * 0.5) +
        sheenColor[2] * sheenK;

      const alphaEdge = clamp((1 - Math.sqrt(r2)) * size * radius, 0, 1);
      data[idx] = linearToSrgbByte(aces(totalR));
      data[idx + 1] = linearToSrgbByte(aces(totalG));
      data[idx + 2] = linearToSrgbByte(aces(totalB));
      data[idx + 3] = Math.round(alphaEdge * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
}
