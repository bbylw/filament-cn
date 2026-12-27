/**
 * Analytic Cook-Torrance GGX sphere renderer on CPU (ImageData).
 * Evaluates microfacet D/G/F terms, Fresnel, prefiltered-approximated studio
 * softbox reflections, clearcoat, Charlie-like sheen, subsurface wrap,
 * anisotropy and thin-film iridescence — then tone maps with ACES.
 * Runs without WebGL so every browser sees real physically-based shading.
 */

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
  lightAzimuth: number; // degrees
};

export const ENV_LABELS: Record<EnvPreset, { label: string; desc: string }> = {
  studio: { label: "中性影棚", desc: "三盏柔光箱 · 5500K 标准显色" },
  tungsten: { label: "钨丝暗房", desc: "3200K 暖主光 · 冷色轮廓补光" },
  daylight: { label: "晴朗户外", desc: "6500K D65 日光 · 蓝天漫射环境" },
  neon: { label: "霓虹街景", desc: "品红与青色高对比双色光源" },
};

function srgbToLinear(c: number) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function hexToLinear(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const num = parseInt(clean, 16);
  return [
    srgbToLinear(((num >> 16) & 255) / 255),
    srgbToLinear(((num >> 8) & 255) / 255),
    srgbToLinear((num & 255) / 255),
  ];
}

function linearToSrgbByte(c: number) {
  const v = Math.max(0, Math.min(1, c));
  const s = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  return Math.round(s * 255);
}

function aces(x: number) {
  const v = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  return Math.max(0, Math.min(1, v));
}

function kelvinLinear(k: number): [number, number, number] {
  const t = k / 100;
  const r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
  const g =
    t <= 66
      ? 99.4708025861 * Math.log(t) - 161.1195681661
      : 288.1221695283 * Math.pow(t - 60, -0.0755);
  const b = t >= 66 ? 255 : 138.5177312231 * Math.log(Math.max(10, t - 10)) - 305.0447927307;
  return [srgbToLinear(r / 255), srgbToLinear(g / 255), srgbToLinear(b / 255)];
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
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0 || 1e-6)));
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
          makeBox([-0.6, 0.55, 0.7], 0.3, 0.22, 5.2, [1, 0.66, 0.34]),
          makeBox([0.88, 0.3, 0.3], 0.08, 0.5, 4.2, [0.55, 0.78, 1]),
          makeBox([0, 0.95, -0.2], 0.4, 0.16, 2.4, [1, 0.78, 0.52]),
        ],
        sky: [0.22, 0.13, 0.08],
        horizon: [0.32, 0.18, 0.1],
        ground: [0.14, 0.08, 0.05],
        ambient: 0.13,
        light1Color: [1, 0.62, 0.3],
        light2Color: [0.5, 0.75, 1],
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
          makeBox([-0.75, 0.45, 0.6], 0.24, 0.42, 7, [1, 0.16, 0.58]),
          makeBox([0.85, 0.35, 0.5], 0.16, 0.5, 7, [0.12, 0.92, 1]),
          makeBox([0, 0.95, 0.2], 0.4, 0.12, 2.2, [0.75, 0.5, 1]),
        ],
        sky: [0.08, 0.04, 0.16],
        horizon: [0.22, 0.08, 0.26],
        ground: [0.02, 0.02, 0.05],
        ambient: 0.07,
        light1Color: [1, 0.18, 0.6],
        light2Color: [0.15, 0.95, 1],
      };
    default:
      return {
        boxes: [
          makeBox([-0.55, 0.62, 0.72], 0.34, 0.25, 6.2, [1, 0.96, 0.9]),
          makeBox([0.88, 0.24, 0.48], 0.09, 0.5, 7.5, [0.86, 0.94, 1]),
          makeBox([0.05, 0.95, -0.28], 0.55, 0.16, 3.6, [1, 1, 1]),
        ],
        sky: [0.2, 0.22, 0.26],
        horizon: [0.42, 0.4, 0.38],
        ground: [0.16, 0.13, 0.11],
        ambient: 0.16,
        light1Color: [1, 0.97, 0.92],
        light2Color: [0.72, 0.88, 1],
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
  // Energy conservation approximation as roughness spreads highlights
  const energy = 1 / (1 + roughness * roughness * 3.4);
  return cx * cy * box.intensity * energy;
}

function sampleEnv(R: Vec3, roughness: number, cfg: EnvConfig): Vec3 {
  const ry = R[1];
  let r =
    cfg.ground[0] + (cfg.sky[0] - cfg.ground[0]) * Math.min(1, Math.max(0, (ry + 0.35) / 1.1));
  let g =
    cfg.ground[1] + (cfg.sky[1] - cfg.ground[1]) * Math.min(1, Math.max(0, (ry + 0.35) / 1.1));
  let b =
    cfg.ground[2] + (cfg.sky[2] - cfg.ground[2]) * Math.min(1, Math.max(0, (ry + 0.35) / 1.1));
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

export function renderGgxSphere(canvas: HTMLCanvasElement, params: MaterialParams, size = 360) {
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const base = hexToLinear(params.baseColor);
  const cfg = envConfig(params.env);
  const metallic = params.metallic;
  const rough = Math.max(0.045, params.roughness);
  const alpha = rough * rough;
  const aniso = Math.max(0, Math.min(0.85, params.anisotropy));

  // Key light direction from azimuth (degrees around Z) + elevation
  const az = (params.lightAzimuth * Math.PI) / 180;
  const L1 = norm([-Math.cos(az) * 0.78, Math.sin(az) * 0.62 + 0.35, 0.78]);
  const L2 = norm([0.78, 0.38, 0.3]);
  const V: Vec3 = [0, 0, 1];
  const keyStrength = 3.4 * params.keyIntensity;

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

    // Anisotropic / isotropic GGX D
    let D: number;
    if (aniso > 0.01) {
      const up: Vec3 = Math.abs(N[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0];
      const T = norm(cross(N, up));
      const B = cross(N, T);
      const hx = dot(H, T);
      const hy = dot(H, B);
      const hz = NdotH;
      const denom = (hx * hx) / (ax * ax) + (hy * hy) / (ay * ay) + hz * hz;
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
    const F0 = f0[0],
      F1 = f0[1],
      F2 = f0[2];
    const fr0 = F0 + (1 - F0) * f5;
    const fr1 = F1 + (1 - F1) * f5;
    const fr2 = F2 + (1 - F2) * f5;

    const scale = ((D * G * NdotL) / (4 * NdotV)) * keyScale(L === L1 ? keyStrength : 2.1);
    out[0] += lightColor[0] * fr0 * scale;
    out[1] += lightColor[1] * fr1 * scale;
    out[2] += lightColor[2] * fr2 * scale;

    // Clearcoat second specular lobe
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
  const radius = 0.88;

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

      // F0 with iridescence interference modulation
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

      // Direct specular (scaled by coat attenuation)
      specOut[0] = specOut[1] = specOut[2] = 0;
      evalLight(N, L1, cfg.light1Color, f0, specOut);
      evalLight(N, L2, cfg.light2Color, f0, specOut);

      // Diffuse (Lambert + subsurface wrap)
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

      // Subsurface warm back-scatter / thickness glow
      const backDot = Math.max(
        0,
        (1 - NdotV) * 0.85 + Math.max(0, -N[0] * 0.5 + N[1] * 0.35) * 0.45,
      );
      const sssGlow = params.subsurface * Math.pow(backDot, 2.4) * 0.46;
      const sssR = sssGlow * 1.45;
      const sssG = sssGlow * 0.36;
      const sssB = sssGlow * 0.06;

      // Prefiltered environment specular (Fresnel with roughness-aware grazing term)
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

      // Sheen rim glow (cloth fibers catch grazing light)
      const sheenPow = Math.pow(1 - NdotV, 4.6);
      const sheenK = params.sheen * sheenPow * 1.15;
      const sheenColor: Vec3 = [
        Math.min(1, Math.sqrt(base[0]) * 1.35 + 0.06),
        Math.min(1, Math.sqrt(base[1]) * 1.35 + 0.06),
        Math.min(1, Math.sqrt(base[2]) * 1.35 + 0.06),
      ];

      // Diffuse-like multi-bounce metallic fill from soft room interior (prevents dead dark lower hemisphere)
      const fillRefl = sampleEnv(
        [N[0] * 0.35, N[1] * 0.2 - 0.15, N[2]],
        Math.min(1, rough + 0.4),
        cfg,
      );
      const metalFill = metallic * (1 - params.clearCoat * 0.2) * 0.62;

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

      const alphaEdge = Math.max(0, Math.min(1, (1 - Math.sqrt(r2)) * size * radius));
      data[idx] = linearToSrgbByte(aces(totalR));
      data[idx + 1] = linearToSrgbByte(aces(totalG));
      data[idx + 2] = linearToSrgbByte(aces(totalB));
      data[idx + 3] = Math.round(alphaEdge * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
}

function keyScale(x: number) {
  return x * 0.26;
}

export function kelvinHex(kelvin: number): string {
  const [r, g, b] = kelvinLinear(kelvin);
  const toByte = (v: number) => Math.round(Math.min(1, Math.pow(v, 1 / 2.2)) * 255);
  return `#${[toByte(r), toByte(g), toByte(b)]
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")}`;
}
