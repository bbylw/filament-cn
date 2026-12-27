import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { ENV_LABELS, renderGgxSphere, type EnvPreset, type MaterialParams } from "../lib/ggxSphere";
import { CodeBlock } from "./CodeBlock";

type Preset = {
  id: string;
  label: string;
  en: string;
  shadingModel: string;
  blurb: string;
  params: MaterialParams;
};

const PRESETS: Preset[] = [
  {
    id: "copper",
    label: "金属",
    en: "COPPER METAL",
    shadingModel: "lit",
    blurb:
      "金属没有漫反射，颜色完全由带通带吸收的有色反射决定。它的 F0 就是 baseColor，而不是贴一层灰色镜面。",
    params: {
      baseColor: "#d48152",
      metallic: 1,
      roughness: 0.24,
      clearCoat: 0,
      clearCoatRoughness: 0.08,
      sheen: 0,
      subsurface: 0,
      iridescence: 0,
      anisotropy: 0,
      env: "studio",
      keyIntensity: 1,
      lightAzimuth: 45,
    },
  },
  {
    id: "clearcoat",
    label: "清漆",
    en: "CLEAR COAT",
    shadingModel: "lit + clearCoat",
    blurb:
      "清漆是在基础层之上再叠一层电介质薄膜。你会看到一大一小两个高光：底层给柔和形体，涂层给锐利天光。",
    params: {
      baseColor: "#283f78",
      metallic: 0,
      roughness: 0.48,
      clearCoat: 1,
      clearCoatRoughness: 0.04,
      sheen: 0,
      subsurface: 0,
      iridescence: 0,
      anisotropy: 0,
      env: "studio",
      keyIntensity: 1.15,
      lightAzimuth: 45,
    },
  },
  {
    id: "cloth",
    label: "绒布",
    en: "VELVET SHEEN",
    shadingModel: "cloth",
    blurb:
      "布料的散射发生在纤维缝隙里。粗糙度接近 0.9 时，边缘会泛起一圈明亮的绒光，而中心保持深沉柔软。",
    params: {
      baseColor: "#8c1d2f",
      metallic: 0,
      roughness: 0.9,
      clearCoat: 0,
      clearCoatRoughness: 0.5,
      sheen: 1,
      subsurface: 0,
      iridescence: 0,
      anisotropy: 0,
      env: "studio",
      keyIntensity: 0.95,
      lightAzimuth: 35,
    },
  },
  {
    id: "subsurface",
    label: "蜜蜡",
    en: "SUBSURFACE WAX",
    shadingModel: "subsurface",
    blurb:
      "光线穿过表皮，在内部散射后从别处离开。背光一侧泛出的暖橙红，正是真实蜡质与皮肤的半透明感来源。",
    params: {
      baseColor: "#e0a256",
      metallic: 0,
      roughness: 0.38,
      clearCoat: 0.25,
      clearCoatRoughness: 0.18,
      sheen: 0,
      subsurface: 1,
      iridescence: 0,
      anisotropy: 0,
      env: "studio",
      keyIntensity: 1,
      lightAzimuth: 60,
    },
  },
  {
    id: "iridescence",
    label: "虹彩",
    en: "IRIDESCENCE",
    shadingModel: "lit + iridescence",
    blurb:
      "薄膜上下表面的反射光发生干涉，相位差随视角改变——于是同一块氧化钛表面会随转动泛出油彩般的虹色。",
    params: {
      baseColor: "#9aa4b2",
      metallic: 0.88,
      roughness: 0.2,
      clearCoat: 0.4,
      clearCoatRoughness: 0.06,
      sheen: 0,
      subsurface: 0,
      iridescence: 1,
      anisotropy: 0,
      env: "studio",
      keyIntensity: 1.2,
      lightAzimuth: 40,
    },
  },
  {
    id: "anisotropy",
    label: "拉丝",
    en: "ANISOTROPY",
    shadingModel: "lit + anisotropy",
    blurb:
      "细微的平行刻痕把高光沿垂直方向拉成带状。铝材、拉丝钢与黑胶唱片边缘，靠的都是各向异性微表面法线分布。",
    params: {
      baseColor: "#c4ccd6",
      metallic: 1,
      roughness: 0.32,
      clearCoat: 0,
      clearCoatRoughness: 0.1,
      sheen: 0,
      subsurface: 0,
      iridescence: 0,
      anisotropy: 0.82,
      env: "studio",
      keyIntensity: 1.1,
      lightAzimuth: 45,
    },
  },
];

const SWATCHES = [
  { hex: "#d48152", name: "紫铜" },
  { hex: "#c4ccd6", name: "银铝" },
  { hex: "#283f78", name: "钴蓝" },
  { hex: "#8c1d2f", name: "绯红" },
  { hex: "#2c6e56", name: "翡翠" },
  { hex: "#e8e2d5", name: "象牙" },
];

type SliderDef = {
  key: keyof Pick<
    MaterialParams,
    | "metallic"
    | "roughness"
    | "clearCoat"
    | "sheen"
    | "subsurface"
    | "iridescence"
    | "anisotropy"
    | "lightAzimuth"
  >;
  label: string;
  en: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
};

const SLIDERS: SliderDef[] = [
  { key: "metallic", label: "金属度", en: "METALLIC", min: 0, max: 1, step: 0.01 },
  { key: "roughness", label: "粗糙度", en: "ROUGHNESS", min: 0.05, max: 1, step: 0.01 },
  { key: "clearCoat", label: "清漆层", en: "CLEARCOAT", min: 0, max: 1, step: 0.01 },
  { key: "sheen", label: "绒光", en: "SHEEN", min: 0, max: 1, step: 0.01 },
  { key: "subsurface", label: "次表面", en: "SUBSURFACE", min: 0, max: 1, step: 0.01 },
  { key: "iridescence", label: "薄膜虹彩", en: "IRIDESCENCE", min: 0, max: 1, step: 0.01 },
  { key: "anisotropy", label: "各向异性", en: "ANISOTROPY", min: 0, max: 0.85, step: 0.01 },
  {
    key: "lightAzimuth",
    label: "主光方位",
    en: "LIGHT ANGLE",
    min: -60,
    max: 120,
    step: 1,
    unit: "°",
  },
];

function fmt(v: number) {
  return v.toFixed(2);
}

function makeCode(p: MaterialParams, presetId: string) {
  const model = p.sheen > 0.4 ? "cloth" : p.subsurface > 0.4 ? "subsurface" : "lit";
  const slug = presetId.replace(/-/g, "_");
  const lines: string[] = [
    "material {",
    `  name : ${slug}_study,`,
    `  shadingModel : ${model},`,
    "  parameters : [",
    "    { type : float3, name : baseColor },",
    "    { type : float,  name : metallic },",
    "    { type : float,  name : roughness }",
  ];
  const opt: string[] = [];
  if (p.clearCoat > 0.01) opt.push("{ type : float,  name : clearCoat }");
  if (p.sheen > 0.01) opt.push("{ type : float3, name : sheenColor }");
  if (p.subsurface > 0.01) opt.push("{ type : float,  name : subsurfacePower }");
  if (p.iridescence > 0.01) opt.push("{ type : float,  name : iridescence }");
  if (p.anisotropy > 0.01) opt.push("{ type : float,  name : anisotropy }");
  opt.forEach((entry) => lines.push(`    ,${entry}`));
  lines.push("  ]", "}", "", "fragment {", "  void material(inout MaterialInputs material) {");
  lines.push(
    `    material.baseColor.rgb = vec3(${p.baseColor.slice(1, 3)}, ${p.baseColor.slice(3, 5)}, ${p.baseColor.slice(5, 7)}).rgb / 255.0;`,
  );
  lines.push(`    material.metallic = ${fmt(p.metallic)};`);
  lines.push(`    material.roughness = ${fmt(p.roughness)};`);
  if (p.clearCoat > 0.01) lines.push(`    material.clearCoat = ${fmt(p.clearCoat)};`);
  if (p.sheen > 0.01) lines.push(`    material.sheenColor = vec3(${fmt(p.sheen * 0.9)});`);
  if (p.subsurface > 0.01)
    lines.push(`    material.subsurfacePower = ${fmt(2 + p.subsurface * 18)};`);
  if (p.iridescence > 0.01) lines.push(`    material.iridescence = ${fmt(p.iridescence)};`);
  if (p.anisotropy > 0.01) lines.push(`    material.anisotropy = ${fmt(p.anisotropy)};`);
  lines.push("    prepareMaterial(material);", "  }", "}");
  // Cleaner hex literal instead of awkward component expression
  const hexLineIndex = lines.findIndex((l) => l.includes("baseColor.rgb ="));
  lines[hexLineIndex] = `    material.baseColor.rgb = float3(${hexToFloat3(p.baseColor)});`;
  return lines.join("\n");
}

function hexToFloat3(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return [lin((n >> 16) & 255), lin((n >> 8) & 255), lin(n & 255)]
    .map((v) => v.toFixed(3))
    .join(", ");
}

export function MaterialOpticsLab() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [activeId, setActiveId] = useState(PRESETS[0].id);
  const [params, setParams] = useState<MaterialParams>(PRESETS[0].params);
  const active = PRESETS.find((item) => item.id === activeId) ?? PRESETS[0];

  useEffect(() => {
    let frame = 0;
    frame = requestAnimationFrame(() => {
      if (canvasRef.current) renderGgxSphere(canvasRef.current, params, 380);
    });
    return () => cancelAnimationFrame(frame);
  }, [params]);

  const update = (patch: Partial<MaterialParams>) => setParams((cur) => ({ ...cur, ...patch }));

  const choosePreset = (item: Preset) => {
    setActiveId(item.id);
    setParams({ ...item.params });
  };

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const index = PRESETS.findIndex((item) => item.id === activeId);
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % PRESETS.length;
    if (event.key === "ArrowLeft") next = (index - 1 + PRESETS.length) % PRESETS.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = PRESETS.length - 1;
    choosePreset(PRESETS[next]);
    document.getElementById(`mat-opt-tab-${PRESETS[next].id}`)?.focus();
  };

  const activeModel = params.sheen > 0.4 ? "cloth" : params.subsurface > 0.4 ? "subsurface" : "lit";

  return (
    <div
      className="optics-lab"
      style={
        {
          "--sphere-tint": params.baseColor,
        } as CSSProperties
      }
    >
      <div className="optics-lab__tabs" role="tablist" aria-label="材质模型预设">
        {PRESETS.map((item, index) => (
          <button
            key={item.id}
            id={`mat-opt-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={activeId === item.id}
            aria-controls="mat-opt-panel"
            tabIndex={activeId === item.id ? 0 : -1}
            className={`optics-lab__tab${activeId === item.id ? " is-active" : ""}`}
            onClick={() => choosePreset(item)}
            onKeyDown={onTabKeyDown}
          >
            <span className="optics-lab__tab-no">0{index + 1}</span>
            <span className="optics-lab__tab-label">{item.label}</span>
            <span className="optics-lab__tab-en">{item.en.split(" ").slice(-1)[0]}</span>
          </button>
        ))}
      </div>

      <div
        id="mat-opt-panel"
        className="optics-lab__grid"
        role="tabpanel"
        aria-labelledby={`mat-opt-tab-${active.id}`}
      >
        <div className="optics-stage">
          <div className="optics-stage__head">
            <span className="optics-stage__chip">
              <i aria-hidden="true" />
              GGX RAYTRACE / CPU
            </span>
            <span className="optics-stage__env">{ENV_LABELS[params.env].label}</span>
          </div>

          <div className="optics-stage__canvas-wrap">
            <div className="optics-stage__reticle" aria-hidden="true" />
            <div className="optics-stage__shadow" aria-hidden="true" />
            <canvas
              ref={canvasRef}
              className="optics-stage__canvas"
              role="img"
              aria-label={`${active.label}材质球实时光线追踪预览，金属度 ${fmt(params.metallic)}，粗糙度 ${fmt(params.roughness)}`}
            />
          </div>

          <div className="optics-stage__foot">
            <span>
              N·V <b>{(0.86).toFixed(2)}</b>
            </span>
            <span>
              F0 <b>{params.metallic > 0.5 ? "albedo" : "0.04"}</b>
            </span>
            <span>
              α <b>{fmt(params.roughness * params.roughness)}</b>
            </span>
            <span>
              模型 <b>{activeModel}</b>
            </span>
          </div>
        </div>

        <div className="optics-controls">
          <div className="optics-controls__intro">
            <span className="optics-controls__kicker">{active.en}</span>
            <p>{active.blurb}</p>
          </div>

          <div className="optics-controls__section">
            <div className="optics-controls__rowhead">
              <span>环境光预设 / IBL SOURCE</span>
            </div>
            <div className="env-pills" role="group" aria-label="选择环境光">
              {(Object.keys(ENV_LABELS) as EnvPreset[]).map((envKey) => (
                <button
                  key={envKey}
                  type="button"
                  aria-pressed={params.env === envKey}
                  className={`env-pill${params.env === envKey ? " is-active" : ""}`}
                  onClick={() => update({ env: envKey })}
                >
                  {ENV_LABELS[envKey].label}
                </button>
              ))}
            </div>
          </div>

          <div className="optics-controls__section">
            <div className="optics-controls__rowhead">
              <span>基础色 / BASE COLOR</span>
              <code>{params.baseColor.toUpperCase()}</code>
            </div>
            <div className="swatch-row" role="group" aria-label="材质基础色">
              {SWATCHES.map((s) => (
                <button
                  key={s.hex}
                  type="button"
                  className={`swatch-chip${params.baseColor.toLowerCase() === s.hex.toLowerCase() ? " is-active" : ""}`}
                  style={{ "--sw": s.hex } as CSSProperties}
                  aria-label={`基础色 ${s.name} ${s.hex}`}
                  aria-pressed={params.baseColor.toLowerCase() === s.hex.toLowerCase()}
                  onClick={() => update({ baseColor: s.hex })}
                />
              ))}
            </div>
          </div>

          <div className="optics-sliders">
            {SLIDERS.map((s) => {
              const value = params[s.key];
              const pct = ((value - s.min) / (s.max - s.min)) * 100;
              return (
                <label className="brdf-slider" key={s.key}>
                  <span className="brdf-slider__top">
                    <span>
                      {s.label} <small>{s.en}</small>
                    </span>
                    <output>{s.unit ? `${Math.round(value)}${s.unit}` : fmt(value)}</output>
                  </span>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    step={s.step}
                    value={value}
                    style={{ "--p": `${pct}%` } as CSSProperties}
                    onChange={(e) => update({ [s.key]: Number(e.target.value) })}
                  />
                </label>
              );
            })}
          </div>

          <div className="optics-code">
            <CodeBlock code={makeCode(params, active.id)} label=".MAT / LIVE PARAMETERS" />
          </div>
        </div>
      </div>

      <div className="optics-lab__features">
        <span className="mono-tag">SHADING EXTENSIONS</span>
        <ul>
          {[
            "clearCoat 清漆",
            "anisotropy 各向异性",
            "iridescence 薄膜虹彩",
            "sheen 绒光",
            "subsurface 次表面散射",
            "transmission 透射折射",
            "retroreflection 逆反射",
          ].map((label) => (
            <li key={label}>{label}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
