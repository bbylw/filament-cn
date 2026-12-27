/**
 * Unified optical physics utilities for Filament CN:
 * - Blackbody Kelvin color temperature math (sRGB, linear, hex, CSS RGB tuple)
 * - Physical camera exposure math (Aperture, Shutter, ISO -> EV100 & linear gain)
 * - Authentic tone mapping operators matching Filament's ColorGrading stage
 * - Shared optical light state and illuminant presets
 */

export type IlluminantPresetId = "tungsten" | "studio" | "daylight" | "sky";

export type ToneOperatorId =
  | "AGX"
  | "ACES"
  | "PBR_NEUTRAL"
  | "GT7"
  | "FILMIC"
  | "DISPLAY_RANGE"
  | "LINEAR";

export type OpticalLightState = {
  preset: IlluminantPresetId;
  kelvin: number;
  keyIntensity: number;
  iblIntensity: number;
  azimuth: number; // degrees, -180..180
  toneMapping: ToneOperatorId;
  aperture: number; // f-stop
  shutterDenom: number; // 1 / shutterDenom seconds
  iso: number;
};

export const APERTURE_STOPS = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16] as const;
export const SHUTTER_DENOMS = [30, 60, 125, 250, 500, 1000] as const;
export const ISO_STOPS = [100, 200, 400, 800, 1600, 3200] as const;

export const ILLUMINANTS: Record<
  IlluminantPresetId,
  {
    id: IlluminantPresetId;
    label: string;
    en: string;
    kelvin: number;
    lux: number;
    ibl: number;
    direction: [number, number, number];
  }
> = {
  tungsten: {
    id: "tungsten",
    label: "钨丝",
    en: "TUNGSTEN",
    kelvin: 2800,
    lux: 88000,
    ibl: 24000,
    direction: [-0.46, -0.68, -0.56],
  },
  studio: {
    id: "studio",
    label: "影棚",
    en: "HALOGEN",
    kelvin: 4300,
    lux: 132000,
    ibl: 34000,
    direction: [-0.22, -0.58, -0.78],
  },
  daylight: {
    id: "daylight",
    label: "日光",
    en: "D65 SUN",
    kelvin: 5600,
    lux: 108000,
    ibl: 30000,
    direction: [-0.35, -0.82, -0.45],
  },
  sky: {
    id: "sky",
    label: "天光",
    en: "COOL SKY",
    kelvin: 8500,
    lux: 46000,
    ibl: 20000,
    direction: [0.42, -0.62, -0.5],
  },
};

export const ILLUMINANT_ORDER: IlluminantPresetId[] = ["tungsten", "studio", "daylight", "sky"];

export const DEFAULT_OPTICAL_LIGHT: OpticalLightState = {
  preset: "tungsten",
  kelvin: 2800,
  keyIntensity: 1.05,
  iblIntensity: 0.95,
  azimuth: -28,
  toneMapping: "AGX",
  aperture: 4,
  shutterDenom: 125,
  iso: 400,
};

export type ToneOperatorMeta = {
  id: ToneOperatorId;
  name: string;
  cn: string;
  summary: string;
  wasmKey: string;
};

export const TONE_OPERATORS: ToneOperatorMeta[] = [
  {
    id: "AGX",
    name: "AgX",
    cn: "电影级去饱和",
    summary: "高光平稳向白点收敛，保留高饱和霓虹与钨丝灯芯的色相连续性，避免偏色断层。",
    wasmKey: "AGX",
  },
  {
    id: "ACES",
    name: "ACES",
    cn: "学院电影标准",
    summary: "高反差 S 型曲线，暗部扎实、高光富有戏剧张力，广泛用于影视与写实游戏管线。",
    wasmKey: "ACES",
  },
  {
    id: "PBR_NEUTRAL",
    name: "PBR Neutral",
    cn: "中性保真",
    summary: "Khronos 规范算子：0.76 以下严格线性保真，仅在亮部温和压缩，忠实还原商品与材质色值。",
    wasmKey: "PBR_NEUTRAL",
  },
  {
    id: "GT7",
    name: "GT7",
    cn: "广域平滑肩部",
    summary: "Gran Turismo / Uchimura 曲线家族，中间调清澈、高光滚降自然，适合户外与车漆反射。",
    wasmKey: "ACES",
  },
  {
    id: "FILMIC",
    name: "Filmic",
    cn: "经典胶片响应",
    summary: "模拟银盐胶片暗部趾部与高光肩部压缩，让强光壁灯与石墙纹理自然过渡。",
    wasmKey: "FILMIC",
  },
  {
    id: "DISPLAY_RANGE",
    name: "Display Range",
    cn: "伪彩曝光诊断",
    summary: "Filament 内置亮度热力图：深蓝提示欠曝、橄榄绿表示中灰安全区、品红与红标示溢出。",
    wasmKey: "DISPLAY_RANGE",
  },
  {
    id: "LINEAR",
    name: "Linear",
    cn: "未映射线性",
    summary: "直接按 sRGB 传输并硬裁切超过 1.0 的能量，用来直观对照高光死白与信息丢失。",
    wasmKey: "LINEAR",
  },
];

export const TONE_OPERATOR_MAP: Record<ToneOperatorId, ToneOperatorMeta> = TONE_OPERATORS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ToneOperatorId, ToneOperatorMeta>,
);

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function srgbToLinear(c: number): number {
  const x = clamp(c, 0, 1);
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}

export function linearToSrgb(c: number): number {
  const x = clamp(c, 0, 1);
  return x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
}

export function kelvinToSrgb(kelvin: number): [number, number, number] {
  const t = clamp(kelvin, 1200, 12000) / 100;
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g =
    t <= 66
      ? 99.4708025861 * Math.log(t) - 161.1195681661
      : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b =
    t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(Math.max(1, t - 10)) - 305.0447927307;

  return [Math.round(clamp(r, 0, 255)), Math.round(clamp(g, 0, 255)), Math.round(clamp(b, 0, 255))];
}

export function kelvinToLinear(kelvin: number): [number, number, number] {
  const [r, g, b] = kelvinToSrgb(kelvin);
  return [srgbToLinear(r / 255), srgbToLinear(g / 255), srgbToLinear(b / 255)];
}

export function kelvinToHex(kelvin: number): string {
  const [r, g, b] = kelvinToSrgb(kelvin);
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

export function kelvinToRgbCsv(kelvin: number): string {
  const [r, g, b] = kelvinToSrgb(kelvin);
  return `${r}, ${g}, ${b}`;
}

export function kelvinDescriptor(kelvin: number): string {
  if (kelvin < 2200) return "烛红灯丝";
  if (kelvin < 3400) return "白炽钨丝";
  if (kelvin < 4600) return "卤素影棚";
  if (kelvin < 6000) return "正午日光";
  if (kelvin < 7400) return "阴天漫射";
  return "高空天光";
}

/**
 * Physical camera EV100 = log2(N^2 / t) - log2(ISO / 100)
 * where t = 1 / shutterDenom seconds.
 */
export function computeEv100(aperture: number, shutterDenom: number, iso: number): number {
  return Math.log2(aperture * aperture * shutterDenom) - Math.log2(iso / 100);
}

export function evToGain(ev100: number, baselineEv = 9.0): number {
  return Math.pow(2, baselineEv - ev100);
}

function acesChannel(x: number): number {
  const v = Math.max(0, x);
  return clamp((v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14), 0, 1);
}

function agxDefaultContrastApprox(x: number): number {
  const x2 = x * x;
  const x4 = x2 * x2;
  return (
    15.5 * x4 * x2 -
    40.14 * x4 * x +
    31.96 * x4 -
    6.868 * x2 * x +
    0.4298 * x2 +
    0.1191 * x -
    0.00232
  );
}

function agxRgb(r: number, g: number, b: number): [number, number, number] {
  // Inset matrix (sRGB linear -> AgX log working space)
  let ir = 0.842479062253094 * r + 0.0784335999999992 * g + 0.0792237451477643 * b;
  let ig = 0.0423282422610123 * r + 0.878468636469772 * g + 0.0791661274605434 * b;
  let ib = 0.0423756549057051 * r + 0.0784336 * g + 0.879142973793104 * b;

  const minEv = -12.47393;
  const maxEv = 4.026069;
  const span = maxEv - minEv;

  ir = clamp((Math.log2(Math.max(ir, 1e-10)) - minEv) / span, 0, 1);
  ig = clamp((Math.log2(Math.max(ig, 1e-10)) - minEv) / span, 0, 1);
  ib = clamp((Math.log2(Math.max(ib, 1e-10)) - minEv) / span, 0, 1);

  ir = agxDefaultContrastApprox(ir);
  ig = agxDefaultContrastApprox(ig);
  ib = agxDefaultContrastApprox(ib);

  // Outset matrix
  let or = 1.19687900512017 * ir - 0.0980208811401368 * ig - 0.0990297440797205 * ib;
  let og = -0.0528968517574562 * ir + 1.15190312990417 * ig - 0.0989611768448433 * ib;
  let ob = -0.0529716355144438 * ir - 0.0980434501171241 * ig + 1.15107367264116 * ib;

  or = Math.pow(Math.max(0, or), 2.2);
  og = Math.pow(Math.max(0, og), 2.2);
  ob = Math.pow(Math.max(0, ob), 2.2);

  return [clamp(or, 0, 1), clamp(og, 0, 1), clamp(ob, 0, 1)];
}

function pbrNeutralRgb(r: number, g: number, b: number): [number, number, number] {
  const startCompression = 0.76;
  const desaturation = 0.15;

  let cr = Math.max(0, r);
  let cg = Math.max(0, g);
  let cb = Math.max(0, b);

  const x = Math.min(cr, cg, cb);
  const offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  cr -= offset;
  cg -= offset;
  cb -= offset;

  const peak = Math.max(cr, cg, cb);
  if (peak < startCompression) return [clamp(cr, 0, 1), clamp(cg, 0, 1), clamp(cb, 0, 1)];

  const d = 1 - startCompression;
  const newPeak = 1 - (d * d) / (peak + d - startCompression);
  const scale = newPeak / Math.max(peak, 1e-6);
  cr *= scale;
  cg *= scale;
  cb *= scale;

  const gMix = 1 - 1 / (desaturation * (peak - newPeak) + 1);
  return [
    clamp(cr + (newPeak - cr) * gMix, 0, 1),
    clamp(cg + (newPeak - cg) * gMix, 0, 1),
    clamp(cb + (newPeak - cb) * gMix, 0, 1),
  ];
}

function uchimuraChannel(x: number): number {
  const v = Math.max(0, x);
  const P = 1.0;
  const a = 1.0;
  const m = 0.22;
  const l = 0.4;
  const c = 1.33;
  const b = 0.0;

  const l0 = ((P - m) * l) / a;
  const S0 = m + l0;
  const S1 = m + a * l0;
  const C2 = (a * P) / (P - S1);
  const CP = -C2 / P;

  const w0 = 1 - clamp(v / m, 0, 1);
  const w0s = w0 * w0 * (3 - 2 * w0);
  const w2 = v < m + l0 ? 0 : 1;
  const w1 = 1 - w0s - w2;

  const T = m * Math.pow(Math.max(v / m, 0), c) + b;
  const S = P - (P - S1) * Math.exp(CP * (v - S0));
  const L = m + a * (v - m);
  return clamp(T * w0s + L * w1 + S * w2, 0, 1);
}

function filmicChannel(x: number): number {
  const v = Math.max(0, x - 0.004);
  // Hejl-Burgess-Dawson filmic approximation (already roughly gamma 2.2)
  const out = (v * (6.2 * v + 0.5)) / (v * (6.2 * v + 1.7) + 0.06);
  return srgbToLinear(clamp(out, 0, 1));
}

function displayRangeRgb(r: number, g: number, b: number): [number, number, number] {
  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // False color stops mapped over log luminance: deep blue -> cyan -> green -> amber -> magenta/red
  const stops: Array<[number, [number, number, number]]> = [
    [0.0, [0.02, 0.04, 0.18]],
    [0.06, [0.06, 0.22, 0.62]],
    [0.18, [0.18, 0.56, 0.44]], // 18% mid-grey safe zone
    [0.45, [0.58, 0.68, 0.22]],
    [0.9, [0.95, 0.58, 0.14]],
    [1.8, [0.94, 0.22, 0.24]],
    [3.5, [0.98, 0.9, 0.94]],
  ];
  if (luma <= 0) return stops[0][1];
  for (let i = 0; i < stops.length - 1; i++) {
    const [a, ca] = stops[i];
    const [bv, cb] = stops[i + 1];
    if (luma <= bv) {
      const t = (luma - a) / (bv - a || 1);
      return [
        ca[0] + (cb[0] - ca[0]) * t,
        ca[1] + (cb[1] - ca[1]) * t,
        ca[2] + (cb[2] - ca[2]) * t,
      ];
    }
  }
  return stops[stops.length - 1][1];
}

export function applyToneMapLinear(
  r: number,
  g: number,
  b: number,
  op: ToneOperatorId,
): [number, number, number] {
  switch (op) {
    case "ACES":
      return [acesChannel(r), acesChannel(g), acesChannel(b)];
    case "AGX":
      return agxRgb(r, g, b);
    case "PBR_NEUTRAL":
      return pbrNeutralRgb(r, g, b);
    case "GT7":
      return [uchimuraChannel(r), uchimuraChannel(g), uchimuraChannel(b)];
    case "FILMIC":
      return [filmicChannel(r), filmicChannel(g), filmicChannel(b)];
    case "DISPLAY_RANGE":
      return displayRangeRgb(r, g, b);
    case "LINEAR":
    default:
      return [clamp(r, 0, 1), clamp(g, 0, 1), clamp(b, 0, 1)];
  }
}

export function applyToneMapRgb(
  r: number,
  g: number,
  b: number,
  op: ToneOperatorId,
): [number, number, number] {
  if (op === "DISPLAY_RANGE") {
    const [dr, dg, db] = displayRangeRgb(r, g, b);
    return [Math.round(dr * 255), Math.round(dg * 255), Math.round(db * 255)];
  }
  const [lr, lg, lb] = applyToneMapLinear(r, g, b, op);
  return [
    Math.round(linearToSrgb(lr) * 255),
    Math.round(linearToSrgb(lg) * 255),
    Math.round(linearToSrgb(lb) * 255),
  ];
}

/**
 * Evaluates perceptual display response [0..1] for an achromatic linear input `x`.
 */
export function evalToneCurveLuma(x: number, op: ToneOperatorId): number {
  const [lr, lg, lb] = applyToneMapLinear(x, x, x, op);
  const lum = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
  if (op === "DISPLAY_RANGE") return clamp(Math.log2(Math.max(x, 1 / 16)) / 6 + 0.65, 0, 1);
  return linearToSrgb(lum);
}
