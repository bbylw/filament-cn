import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ENV_LABELS,
  type EnvPreset,
  type MaterialParams,
  type SpecimenShape,
} from "../lib/ggxSphere";
import { clamp, srgbToLinear } from "../lib/optics";
import { renderPbrSpecimen } from "../lib/pbrShaderball";
import { BrdfLobePlot } from "./BrdfLobePlot";
import { CodeBlock } from "./CodeBlock";

type Preset = {
  id: string;
  label: string;
  en: string;
  blurb: string;
  params: MaterialParams;
};

type DragMode = "light" | "orbit";

const PRESETS: Preset[] = [
  {
    id: "copper",
    label: "紫铜金属",
    en: "COPPER",
    blurb:
      "车削紫铜导体没有漫反射，颜色由有色镜面反射决定；配合影棚负补光黑旗，高光边缘与暗部反差如实呈现。",
    params: {
      baseColor: "#c87849",
      metallic: 1,
      roughness: 0.22,
      clearCoat: 0,
      clearCoatRoughness: 0.08,
      sheen: 0,
      subsurface: 0,
      iridescence: 0,
      anisotropy: 0,
      microTexture: "lathe",
      env: "studio",
      keyIntensity: 1.08,
      lightAzimuth: -38,
      lightElevation: 34,
    },
  },
  {
    id: "clearcoat",
    label: "钴蓝清漆",
    en: "CLEAR COAT",
    blurb:
      "金属珠光底漆叠加 IOR 1.5 电介质清漆层：底层金属微粒呈现细腻闪烁，外层清漆映出锐利影棚条形灯带。",
    params: {
      baseColor: "#20448c",
      metallic: 0.62,
      roughness: 0.36,
      clearCoat: 1,
      clearCoatRoughness: 0.03,
      sheen: 0,
      subsurface: 0,
      iridescence: 0,
      anisotropy: 0,
      microTexture: "flakes",
      env: "studio",
      keyIntensity: 1.22,
      lightAzimuth: -34,
      lightElevation: 36,
    },
  },
  {
    id: "cloth",
    label: "绯红绒布",
    en: "CLOTH SHEEN",
    blurb:
      "斜纹绒布法线叠加 Charlie 掠射绒光模型：受光面深沉柔和，切面边缘与切口倒角自然泛出丝绒光泽。",
    params: {
      baseColor: "#6b0d1e",
      metallic: 0,
      roughness: 0.88,
      clearCoat: 0,
      clearCoatRoughness: 0.5,
      sheen: 1,
      subsurface: 0,
      iridescence: 0,
      anisotropy: 0,
      microTexture: "weave",
      env: "studio",
      keyIntensity: 1.04,
      lightAzimuth: -30,
      lightElevation: 30,
    },
  },
  {
    id: "subsurface",
    label: "透光蜜蜡",
    en: "SUBSURFACE",
    blurb:
      "光线在介质内部多次散射后从薄壁处透出。切口边缘经实时 SDF 厚度探测，呈显出真实温润的蜜橙透光感。",
    params: {
      baseColor: "#d9892a",
      metallic: 0,
      roughness: 0.36,
      clearCoat: 0.12,
      clearCoatRoughness: 0.28,
      sheen: 0,
      subsurface: 1,
      iridescence: 0,
      anisotropy: 0,
      microTexture: "organic",
      env: "tungsten",
      keyIntensity: 1.12,
      lightAzimuth: -46,
      lightElevation: 26,
    },
  },
  {
    id: "iridescence",
    label: "氧化虹彩",
    en: "IRIDESCENCE",
    blurb:
      "基于 RGB 光程差薄膜干涉公式计算，深烟钛合金表面随视角自然过渡出青蓝、紫烟与香槟金镀膜质感。",
    params: {
      baseColor: "#4b5361",
      metallic: 0.94,
      roughness: 0.14,
      clearCoat: 0.28,
      clearCoatRoughness: 0.04,
      sheen: 0,
      subsurface: 0,
      iridescence: 1.0,
      anisotropy: 0,
      microTexture: "lathe",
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
    blurb:
      "径向 CNC 拉丝微槽配合各向异性 GGX 方程，将原本点状的高光沿切线垂直方向拉展成柔和的金属光带。",
    params: {
      baseColor: "#bcb6ac",
      metallic: 1,
      roughness: 0.27,
      clearCoat: 0,
      clearCoatRoughness: 0.1,
      sheen: 0,
      subsurface: 0,
      iridescence: 0,
      anisotropy: 0.86,
      microTexture: "brushed",
      env: "studio",
      keyIntensity: 1.1,
      lightAzimuth: -36,
      lightElevation: 34,
    },
  },
];

const SHAPES: Array<{ id: SpecimenShape; label: string }> = [
  { id: "shaderball", label: "材质球" },
  { id: "sphere", label: "校准球" },
  { id: "torus", label: "光学环" },
];

const SWATCHES = [
  { hex: "#c87849", name: "紫铜" },
  { hex: "#bcb6ac", name: "钛银" },
  { hex: "#1d3566", name: "钴蓝" },
  { hex: "#7d1628", name: "绯红" },
  { hex: "#285e4b", name: "翡翠" },
  { hex: "#3e444f", name: "烟钛" },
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
  { key: "anisotropy", label: "各向异性", en: "ANISOTROPY", min: 0, max: 0.88 },
];

// CSS sRGB matches for seamless WebGL floor feathering
const SHELF_BG: [number, number, number] = [0.047, 0.043, 0.039]; // --chamber #0c0b0a
const INSPECTOR_BG: [number, number, number] = [0.071, 0.063, 0.055]; // --bench #12100e

function hexToFloat3(hex: string) {
  const clean = hex.replace("#", "");
  const n = parseInt(clean.length === 6 ? clean : "c87849", 16);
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
  const dragStartRef = useRef({ x: 0, y: 0, yaw: 20, pitch: 15 });

  const [activeId, setActiveId] = useState(PRESETS[0].id);
  const [params, setParams] = useState<MaterialParams>(PRESETS[0].params);
  const [shape, setShape] = useState<SpecimenShape>("shaderball");
  const [dragMode, setDragMode] = useState<DragMode>("light");
  const [camera, setCamera] = useState({ yaw: -8, pitch: 14 });
  const [sweepLight, setSweepLight] = useState({ az: -36, el: 34 });
  const [showCode, setShowCode] = useState(false);

  const active = PRESETS.find((item) => item.id === activeId) ?? PRESETS[0];

  // Render all 6 sculpted 3D shaderballs on the shelf synchronously under one shared sweeping light
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      PRESETS.forEach((preset, idx) => {
        const canvas = shelfCanvasRefs.current[idx];
        if (!canvas) return;
        renderPbrSpecimen(
          canvas,
          {
            ...preset.params,
            lightAzimuth: sweepLight.az,
            lightElevation: sweepLight.el,
          },
          {
            size: 192,
            shape: "shaderball",
            camYaw: -8,
            camPitch: 14,
            samples: 1,
            background: SHELF_BG,
          },
        );
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [sweepLight]);

  // Render large interactive inspector specimen with 2x RGSS subpixel AA
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      if (!inspectorCanvasRef.current) return;
      renderPbrSpecimen(inspectorCanvasRef.current, params, {
        size: 420,
        shape,
        camYaw: camera.yaw,
        camPitch: camera.pitch,
        samples: 2,
        background: INSPECTOR_BG,
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [params, shape, camera]);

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
    const az = Math.round((nx - 0.5) * 140);
    const el = Math.round(58 - ny * 60);
    setSweepLight({ az, el });
  };

  const onInspectorDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    draggingRef.current = true;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      yaw: camera.yaw,
      pitch: camera.pitch,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    if (dragMode === "light") updateLightFromCanvas(e);
  };

  const onInspectorMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    if (dragMode === "orbit") {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      setCamera({
        yaw: Math.round(dragStartRef.current.yaw - dx * 0.45),
        pitch: Math.round(clamp(dragStartRef.current.pitch + dy * 0.35, -18, 62)),
      });
    } else {
      updateLightFromCanvas(e);
    }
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
      lightElevation: Math.round(68 - ny * 92),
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
      {/* Synchronized 6-Specimen Sculpted 3D Shaderball Shelf */}
      <div className="specimen-shelf-wrap">
        <div className="specimen-shelf__head">
          <span>扫光标本架 · 移动指针以同一束光源横扫六枚 3D 剖面材质球</span>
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
                    width={192}
                    height={192}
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

      {/* Large 3D Inspector + Geometry / Drag Controls + BRDF Plot */}
      <div
        id="specimen-inspector"
        className="inspector"
        role="tabpanel"
        aria-labelledby={`specimen-tab-${active.id}`}
      >
        <div className="inspector__visual">
          <div className="inspector__stage">
            <div className="inspector__stage-top">
              <div className="stage-switch" role="group" aria-label="切换标本几何体">
                {SHAPES.map((s) => (
                  <button
                    key={s.id}
                    id={`specimen-shape-${s.id}`}
                    type="button"
                    aria-pressed={shape === s.id}
                    className={shape === s.id ? "is-active" : ""}
                    onClick={() => setShape(s.id)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <span className="mono-dim">{ENV_LABELS[params.env].label}</span>
            </div>

            <div className="inspector__canvas-box">
              <canvas
                ref={inspectorCanvasRef}
                id="ggx-inspector-canvas"
                className="inspector__canvas"
                role="img"
                aria-label={`${active.label} 3D WebGL 2 实时光线步进渲染标本`}
                onPointerDown={onInspectorDown}
                onPointerMove={onInspectorMove}
                onPointerUp={onInspectorUp}
                onPointerCancel={onInspectorUp}
              />
            </div>

            <div className="inspector__stage-foot">
              <div
                className="stage-switch stage-switch--compact"
                role="group"
                aria-label="拖拽模式"
              >
                <button
                  id="drag-mode-light"
                  type="button"
                  aria-pressed={dragMode === "light"}
                  className={dragMode === "light" ? "is-active" : ""}
                  onClick={() => setDragMode("light")}
                >
                  拖拽光源
                </button>
                <button
                  id="drag-mode-orbit"
                  type="button"
                  aria-pressed={dragMode === "orbit"}
                  className={dragMode === "orbit" ? "is-active" : ""}
                  onClick={() => setDragMode("orbit")}
                >
                  旋转标本
                </button>
              </div>
              <span className="mono-dim">
                {dragMode === "orbit"
                  ? `YAW ${camera.yaw}° · PITCH ${camera.pitch}°`
                  : `AZ ${params.lightAzimuth}° · EL ${params.lightElevation}°`}
              </span>
            </div>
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
