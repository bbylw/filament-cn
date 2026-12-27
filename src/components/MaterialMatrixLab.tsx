import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ENV_LABELS, renderGgxSphere, type EnvPreset, type MaterialParams } from "../lib/ggxSphere";
import { clamp, srgbToLinear } from "../lib/optics";
import { BrdfLobePlot } from "./BrdfLobePlot";
import { CodeBlock } from "./CodeBlock";

type Preset = {
  id: string;
  label: string;
  en: string;
  blurb: string;
  params: MaterialParams;
};

const PRESETS: Preset[] = [
  {
    id: "copper",
    label: "紫铜金属",
    en: "COPPER",
    blurb: "导体没有漫反射，颜色由带通吸收的有色镜面反射决定，F0 直接取自 baseColor。",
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
      env: "tungsten",
      keyIntensity: 1.05,
      lightAzimuth: -38,
      lightElevation: 32,
    },
  },
  {
    id: "clearcoat",
    label: "钴蓝清漆",
    en: "CLEAR COAT",
    blurb: "车漆与钢琴漆是在基础层之上叠一层电介质薄膜：底层给出柔和形体，清漆给出锐利天光高光。",
    params: {
      baseColor: "#284176",
      metallic: 0.15,
      roughness: 0.48,
      clearCoat: 1,
      clearCoatRoughness: 0.04,
      sheen: 0,
      subsurface: 0,
      iridescence: 0,
      anisotropy: 0,
      env: "studio",
      keyIntensity: 1.15,
      lightAzimuth: -36,
      lightElevation: 34,
    },
  },
  {
    id: "cloth",
    label: "绯红绒布",
    en: "CLOTH SHEEN",
    blurb: "织物微纤维在掠射角形成明亮绒光（sheen），同时保持中心深沉柔软的漫反射明暗过渡。",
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
      keyIntensity: 1.0,
      lightAzimuth: -30,
      lightElevation: 28,
    },
  },
  {
    id: "subsurface",
    label: "透光蜜蜡",
    en: "SUBSURFACE",
    blurb: "光线穿透表层后在介质内部散射再逸出，背光边缘泛出的暖橙红正是蜡质与皮肤的半透明感。",
    params: {
      baseColor: "#e09f52",
      metallic: 0,
      roughness: 0.36,
      clearCoat: 0.28,
      clearCoatRoughness: 0.16,
      sheen: 0,
      subsurface: 1,
      iridescence: 0,
      anisotropy: 0,
      env: "tungsten",
      keyIntensity: 1.05,
      lightAzimuth: -48,
      lightElevation: 24,
    },
  },
  {
    id: "iridescence",
    label: "氧化虹彩",
    en: "IRIDESCENCE",
    blurb: "薄膜上下表面的反射光发生干涉，相位差随视角 N·V 连续变化，在同一块金属上晕出油彩光谱。",
    params: {
      baseColor: "#9aa4b2",
      metallic: 0.9,
      roughness: 0.2,
      clearCoat: 0.4,
      clearCoatRoughness: 0.06,
      sheen: 0,
      subsurface: 0,
      iridescence: 1,
      anisotropy: 0,
      env: "studio",
      keyIntensity: 1.2,
      lightAzimuth: -32,
      lightElevation: 36,
    },
  },
  {
    id: "anisotropy",
    label: "拉丝钛铝",
    en: "ANISOTROPY",
    blurb: "平行加工刻痕将高光沿切线法线垂直方向拉成光带，常见于拉丝不锈钢、镜头卡口与黑胶唱片。",
    params: {
      baseColor: "#c8beb2",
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
      lightAzimuth: -38,
      lightElevation: 34,
    },
  },
];

const SWATCHES = [
  { hex: "#d48152", name: "紫铜" },
  { hex: "#c8beb2", name: "钛银" },
  { hex: "#284176", name: "钴蓝" },
  { hex: "#8c1d2f", name: "绯红" },
  { hex: "#2e6b54", name: "翡翠" },
  { hex: "#e8e0d2", name: "象牙" },
];

type SliderKey =
  | "metallic"
  | "roughness"
  | "clearCoat"
  | "sheen"
  | "subsurface"
  | "iridescence"
  | "anisotropy";

const SLIDERS: Array<{ key: SliderKey; label: string; en: string; min: number; max: number }> = [
  { key: "metallic", label: "金属度", en: "METALLIC", min: 0, max: 1 },
  { key: "roughness", label: "粗糙度", en: "ROUGHNESS", min: 0.05, max: 1 },
  { key: "clearCoat", label: "清漆层", en: "CLEARCOAT", min: 0, max: 1 },
  { key: "sheen", label: "绒光", en: "SHEEN", min: 0, max: 1 },
  { key: "subsurface", label: "次表面", en: "SUBSURFACE", min: 0, max: 1 },
  { key: "iridescence", label: "薄膜虹彩", en: "IRIDESCENCE", min: 0, max: 1 },
  { key: "anisotropy", label: "各向异性", en: "ANISOTROPY", min: 0, max: 0.85 },
];

function hexToFloat3(hex: string) {
  const clean = hex.replace("#", "");
  const n = parseInt(clean.length === 6 ? clean : "d48152", 16);
  const lin = (v: number) => srgbToLinear(v / 255).toFixed(3);
  return `${lin((n >> 16) & 255)}, ${lin((n >> 8) & 255)}, ${lin(n & 255)}`;
}

function makeMatCode(p: MaterialParams, presetId: string): string {
  const model = p.sheen > 0.4 ? "cloth" : p.subsurface > 0.4 ? "subsurface" : "lit";
  const slug = presetId.replace(/-/g, "_");
  const paramsList = [
    "    { type : float3, name : baseColor }",
    "    { type : float,  name : metallic }",
    "    { type : float,  name : roughness }",
  ];
  if (p.clearCoat > 0.01) paramsList.push("    { type : float,  name : clearCoat }");
  if (p.sheen > 0.01) paramsList.push("    { type : float3, name : sheenColor }");
  if (p.subsurface > 0.01) paramsList.push("    { type : float,  name : subsurfacePower }");
  if (p.iridescence > 0.01) paramsList.push("    { type : float,  name : iridescence }");
  if (p.anisotropy > 0.01) paramsList.push("    { type : float,  name : anisotropy }");

  const body = [
    `    material.baseColor.rgb = float3(${hexToFloat3(p.baseColor)});`,
    `    material.metallic = ${p.metallic.toFixed(2)};`,
    `    material.roughness = ${p.roughness.toFixed(2)};`,
  ];
  if (p.clearCoat > 0.01) body.push(`    material.clearCoat = ${p.clearCoat.toFixed(2)};`);
  if (p.sheen > 0.01) {
    const s = (p.sheen * 0.9).toFixed(2);
    body.push(`    material.sheenColor = float3(${s}, ${s}, ${s});`);
  }
  if (p.subsurface > 0.01) {
    body.push(`    material.subsurfacePower = ${(2 + p.subsurface * 18).toFixed(1)};`);
  }
  if (p.iridescence > 0.01) body.push(`    material.iridescence = ${p.iridescence.toFixed(2)};`);
  if (p.anisotropy > 0.01) body.push(`    material.anisotropy = ${p.anisotropy.toFixed(2)};`);
  body.push("    prepareMaterial(material);");

  return [
    "material {",
    `  name : ${slug}_study,`,
    `  shadingModel : ${model},`,
    "  parameters : [",
    paramsList.join(",\n"),
    "  ]",
    "}",
    "",
    "fragment {",
    "  void material(inout MaterialInputs material) {",
    ...body,
    "  }",
    "}",
  ].join("\n");
}

export function MaterialMatrixLab() {
  const shelfCanvasRefs = useRef<Array<HTMLCanvasElement | null>>([]);
  const inspectorCanvasRef = useRef<HTMLCanvasElement>(null);
  const draggingRef = useRef(false);

  const [activeId, setActiveId] = useState(PRESETS[0].id);
  const [params, setParams] = useState<MaterialParams>(PRESETS[0].params);
  const [sweepLight, setSweepLight] = useState({ az: -36, el: 34 });
  const [showCode, setShowCode] = useState(false);

  const active = PRESETS.find((item) => item.id === activeId) ?? PRESETS[0];

  // Re-render all 6 specimen shelf spheres synchronously under one shared sweeping light
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      PRESETS.forEach((preset, idx) => {
        const canvas = shelfCanvasRefs.current[idx];
        if (!canvas) return;
        renderGgxSphere(
          canvas,
          {
            ...preset.params,
            lightAzimuth: sweepLight.az,
            lightElevation: sweepLight.el,
          },
          116,
        );
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [sweepLight]);

  // Re-render large interactive specimen sphere
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      if (inspectorCanvasRef.current) {
        renderGgxSphere(inspectorCanvasRef.current, params, 340);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [params]);

  const update = (patch: Partial<MaterialParams>) => setParams((cur) => ({ ...cur, ...patch }));

  const choosePreset = (preset: Preset) => {
    setActiveId(preset.id);
    setParams({
      ...preset.params,
      lightAzimuth: sweepLight.az,
      lightElevation: sweepLight.el,
    });
  };

  const onShelfPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    const ny = clamp((e.clientY - rect.top) / Math.max(1, rect.height), 0, 1);
    const az = Math.round((nx - 0.5) * 145);
    const el = Math.round(62 - ny * 72);
    setSweepLight({ az, el });
  };

  const onInspectorDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateLightFromCanvas(e);
  };

  const onInspectorMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    updateLightFromCanvas(e);
  };

  const onInspectorUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const updateLightFromCanvas = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    const ny = clamp((e.clientY - rect.top) / Math.max(1, rect.height), 0, 1);
    update({
      lightAzimuth: Math.round((nx - 0.5) * 170),
      lightElevation: Math.round(68 - ny * 98),
    });
  };

  const onTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const index = PRESETS.findIndex((item) => item.id === activeId);
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % PRESETS.length;
    if (event.key === "ArrowLeft") next = (index - 1 + PRESETS.length) % PRESETS.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = PRESETS.length - 1;
    choosePreset(PRESETS[next]);
    document.getElementById(`specimen-tab-${PRESETS[next].id}`)?.focus();
  };

  return (
    <div className="matrix-lab">
      {/* Synchronized 6-Specimen Light-Sweep Shelf */}
      <div className="specimen-shelf-wrap">
        <div className="specimen-shelf__head">
          <span>扫光标本架 · 移动指针以同一束光源横扫六种材质模型</span>
          <span className="mono-dim">
            AZ {sweepLight.az > 0 ? "+" : ""}
            {sweepLight.az}° · EL {sweepLight.el}°
          </span>
        </div>

        <div
          className="specimen-shelf"
          role="tablist"
          aria-label="六种 Filament 材质标本"
          onPointerMove={onShelfPointerMove}
        >
          {PRESETS.map((preset, idx) => {
            const selected = preset.id === activeId;
            return (
              <button
                key={preset.id}
                id={`specimen-tab-${preset.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls="specimen-inspector"
                tabIndex={selected ? 0 : -1}
                className={`specimen-cell${selected ? " is-active" : ""}`}
                onClick={() => choosePreset(preset)}
                onKeyDown={onTabKeyDown}
              >
                <div className="specimen-cell__orb">
                  <canvas
                    ref={(el) => {
                      shelfCanvasRefs.current[idx] = el;
                    }}
                    width={116}
                    height={116}
                    aria-hidden="true"
                  />
                </div>
                <strong>{preset.label}</strong>
                <small>{preset.en}</small>
              </button>
            );
          })}
        </div>
      </div>

      {/* Large Direct-Drag Inspector + BRDF Plot + Controls */}
      <div
        id="specimen-inspector"
        className="inspector"
        role="tabpanel"
        aria-labelledby={`specimen-tab-${active.id}`}
      >
        <div className="inspector__visual">
          <div className="inspector__stage">
            <div className="inspector__stage-top">
              <span className="mono-tag">GGX DIRECT SOLVE</span>
              <span className="mono-dim">{ENV_LABELS[params.env].label}</span>
            </div>
            <div className="inspector__canvas-box">
              <div className="inspector__shadow" aria-hidden="true" />
              <canvas
                ref={inspectorCanvasRef}
                id="ggx-inspector-canvas"
                className="inspector__canvas"
                role="img"
                aria-label={`${active.label}实时微表面渲染球体，可直接拖动改变主光方位与高度`}
                onPointerDown={onInspectorDown}
                onPointerMove={onInspectorMove}
                onPointerUp={onInspectorUp}
                onPointerCancel={onInspectorUp}
              />
            </div>
            <p className="inspector__hint">
              在球面上拖动改变光源方向（AZ {params.lightAzimuth}° / EL {params.lightElevation}°）
            </p>
          </div>

          <BrdfLobePlot params={params} />
        </div>

        <div className="inspector__controls">
          <div className="inspector__intro">
            <h3>{active.label}</h3>
            <p>{active.blurb}</p>
          </div>

          <div className="inspector__block">
            <div className="camera-panel__rowhead">
              <span>环境反射源 IBL</span>
              <span className="mono-dim">{ENV_LABELS[params.env].desc}</span>
            </div>
            <div className="seg-row" role="group" aria-label="选择环境光预设">
              {(Object.keys(ENV_LABELS) as EnvPreset[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={params.env === key}
                  className={params.env === key ? "is-active" : ""}
                  onClick={() => update({ env: key })}
                >
                  {ENV_LABELS[key].label}
                </button>
              ))}
            </div>
          </div>

          <div className="inspector__block">
            <div className="camera-panel__rowhead">
              <span>基础色 BASE COLOR</span>
              <span className="mono-dim">{params.baseColor.toUpperCase()}</span>
            </div>
            <div className="swatch-row">
              {SWATCHES.map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  className={`swatch-btn${params.baseColor.toLowerCase() === sw.hex.toLowerCase() ? " is-active" : ""}`}
                  style={{ "--sw": sw.hex } as CSSProperties}
                  aria-label={`选择基础色 ${sw.name}`}
                  aria-pressed={params.baseColor.toLowerCase() === sw.hex.toLowerCase()}
                  onClick={() => update({ baseColor: sw.hex })}
                />
              ))}
              <label className="swatch-custom" title="自定义基础色">
                <span>自定义</span>
                <input
                  type="color"
                  aria-label="自定义材质基础色"
                  value={params.baseColor}
                  onChange={(e) => update({ baseColor: e.target.value })}
                />
              </label>
            </div>
          </div>

          <div className="param-list">
            {SLIDERS.map((s) => {
              const value = params[s.key];
              const pct = ((value - s.min) / (s.max - s.min)) * 100;
              return (
                <label className="hair-slider" key={s.key}>
                  <span className="hair-slider__top">
                    <span>
                      {s.label} <small>{s.en}</small>
                    </span>
                    <output>{value.toFixed(2)}</output>
                  </span>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    step={0.01}
                    value={value}
                    style={{ "--p": `${pct}%` } as CSSProperties}
                    onChange={(e) => update({ [s.key]: Number(e.target.value) })}
                  />
                </label>
              );
            })}
          </div>

          <div className="inspector__code-toggle">
            <button
              type="button"
              id="toggle-mat-source"
              className="btn-line"
              aria-expanded={showCode}
              onClick={() => setShowCode((v) => !v)}
            >
              {showCode ? "隐藏 .mat 源码" : "查看生成的 Filament .mat 源码"}
            </button>
          </div>

          {showCode && (
            <div className="inspector__code">
              <CodeBlock code={makeMatCode(params, active.id)} label=".MAT / LIVE SHADER" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
