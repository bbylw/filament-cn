import { useEffect, useRef, useState, type CSSProperties, type MutableRefObject } from "react";
import { asset } from "../lib/site";
import { kelvinHex } from "../lib/ggxSphere";

export type PresetId = "daylight" | "tungsten" | "studio" | "moonlight";
export type ToneMappingId = "ACES" | "AGX" | "PBR_NEUTRAL" | "FILMIC";
type Status = "idle" | "loading" | "ready" | "error";

type FilamentModule = Record<string, any>;

export type BenchLight = {
  preset: PresetId;
  kelvin: number;
  key: number;
  ibl: number;
  azimuth: number;
  ev: number;
  toneMapping: ToneMappingId;
};

export const DEFAULT_LIGHT: BenchLight = {
  preset: "daylight",
  kelvin: 5600,
  key: 1,
  ibl: 1,
  azimuth: 0,
  ev: 0,
  toneMapping: "ACES",
};

export const LIGHT_PRESETS: Record<
  PresetId,
  {
    label: string;
    en: string;
    kelvin: number;
    lux: number;
    color: [number, number, number];
    direction: [number, number, number];
    intensity: number;
    ibl: number;
    clear: [number, number, number, number];
  }
> = {
  daylight: {
    label: "正午日光",
    en: "D65 SUN",
    kelvin: 5600,
    lux: 108000,
    color: [1, 0.93, 0.82],
    direction: [-0.35, -0.82, -0.45],
    intensity: 108000,
    ibl: 30000,
    clear: [0.018, 0.019, 0.024, 1],
  },
  tungsten: {
    label: "钨丝暖灯",
    en: "TUNGSTEN",
    kelvin: 2900,
    lux: 82000,
    color: [1, 0.64, 0.34],
    direction: [0.5, -0.72, -0.32],
    intensity: 92000,
    ibl: 22000,
    clear: [0.028, 0.017, 0.011, 1],
  },
  studio: {
    label: "柔光影棚",
    en: "STUDIO",
    kelvin: 4300,
    lux: 145000,
    color: [1, 0.97, 0.92],
    direction: [-0.18, -0.55, -0.82],
    intensity: 145000,
    ibl: 38000,
    clear: [0.016, 0.018, 0.021, 1],
  },
  moonlight: {
    label: "冷蓝天光",
    en: "COOL SKY",
    kelvin: 8600,
    lux: 36000,
    color: [0.52, 0.74, 1],
    direction: [0.42, -0.62, -0.5],
    intensity: 36000,
    ibl: 18000,
    clear: [0.009, 0.016, 0.03, 1],
  },
};

export const TONE_OPTIONS: { id: ToneMappingId; label: string }[] = [
  { id: "ACES", label: "ACES" },
  { id: "AGX", label: "AgX" },
  { id: "PBR_NEUTRAL", label: "Neutral" },
  { id: "FILMIC", label: "Filmic" },
];

type ViewerControls = {
  apply: (s: BenchLight) => void;
  setAutoRotate: (value: boolean) => void;
  resetView: () => void;
};

function kelvinToLinear(kelvin: number): [number, number, number] {
  const t = kelvin / 100;
  const r = t <= 66 ? 255 : 329.7 * (t - 60) ** -0.1332;
  const g =
    t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * (t - 60) ** -0.0755;
  const b = t >= 66 ? 255 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const toLinear = (channel: number) => {
    const c = Math.min(1, Math.max(0, channel / 255));
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [toLinear(r), toLinear(g), toLinear(b)];
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

declare global {
  interface Window {
    Filament?: FilamentModule;
  }
}

let scriptPromise: Promise<void> | null = null;

function loadFilamentScript() {
  if (window.Filament) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = asset("filament/filament.js");
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Filament 运行时加载失败"));
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

function supportsWebGL2() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2"));
  } catch {
    return false;
  }
}

async function loadCompressedAsset(url: string, nativeFetch: typeof fetch) {
  if (typeof DecompressionStream === "undefined") return null;
  try {
    const response = await nativeFetch(`${url}.gz`, { cache: "force-cache" });
    if (!response.ok || !response.body) return null;
    const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
    return await new Response(stream).arrayBuffer();
  } catch {
    return null;
  }
}

async function withCompressedIbl<T>(iblUrl: string, run: () => Promise<T>) {
  const nativeFetch = window.fetch.bind(window);
  const compressed = loadCompressedAsset(iblUrl, nativeFetch);
  let served = false;

  const patchedFetch: typeof window.fetch = async (input, init) => {
    const target =
      typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!served && target.endsWith("/default_env_ibl.ktx")) {
      const buffer = await compressed;
      if (buffer) {
        served = true;
        return new Response(buffer, {
          headers: { "Content-Type": "application/octet-stream" },
        });
      }
    }
    return nativeFetch(input, init);
  };

  window.fetch = patchedFetch;
  try {
    return await run();
  } finally {
    if (window.fetch === patchedFetch) window.fetch = nativeFetch;
  }
}

type Props = {
  light: BenchLight;
  onChange: (patch: Partial<BenchLight>) => void;
  onPreset: (preset: PresetId) => void;
};

export function FilamentViewer({ light, onChange, onPreset }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controlsRef = useRef<ViewerControls | null>(null);
  const startedRef = useRef(false);
  const [canWebGL2] = useState(() => supportsWebGL2());
  const [active, setActive] = useState(() => {
    if (typeof window === "undefined") return false;
    return (
      canWebGL2 &&
      window.matchMedia("(min-width: 900px)").matches &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  });
  const [status, setStatus] = useState<Status>("idle");
  const [autoRotate, setAutoRotate] = useState(true);
  const [noticeDismissed, setNoticeDismissed] = useState(false);

  useEffect(() => {
    if (!active || startedRef.current) return;
    startedRef.current = true;
    setStatus("loading");

    let disposed = false;
    let cleanup: (() => void) | null = null;

    const boot = async () => {
      try {
        if (!supportsWebGL2()) throw new Error("当前浏览器未提供 WebGL 2");
        await loadFilamentScript();
        const F = window.Filament;
        if (!F) throw new Error("Filament 运行时不可用");
        if (disposed) return;

        const meshUrl = asset("models/helmet/FlightHelmet.gltf");
        const iblUrl = asset("models/helmet/default_env/default_env_ibl.ktx");

        await withCompressedIbl(
          iblUrl,
          () =>
            new Promise<void>((resolve, reject) => {
              const timeout = window.setTimeout(
                () => reject(new Error("Filament 初始化超时")),
                60000,
              );
              try {
                F.init([meshUrl, iblUrl], () => {
                  window.clearTimeout(timeout);
                  resolve();
                });
              } catch (error) {
                window.clearTimeout(timeout);
                reject(error);
              }
            }),
        );

        if (disposed) return;
        const readyF = window.Filament;
        if (!readyF) throw new Error("Filament 模块未挂载");
        const readyDeadline = performance.now() + 8000;
        while (
          (!readyF.Engine ||
            !readyF.EntityManager ||
            !readyF.LightManager ||
            !readyF.ColorGrading) &&
          performance.now() < readyDeadline
        ) {
          await new Promise((resolve) => window.setTimeout(resolve, 20));
        }
        if (
          !readyF.Engine ||
          !readyF.EntityManager ||
          !readyF.LightManager ||
          !readyF.ColorGrading
        ) {
          throw new Error("Filament 模块导出未就绪");
        }

        const canvas = canvasRef.current;
        if (!canvas) return;
        cleanup = buildScene(readyF, canvas, meshUrl, iblUrl, light, setStatus, controlsRef);
      } catch {
        if (disposed) return;
        setStatus("error");
      }
    };

    void boot();

    return () => {
      disposed = true;
      cleanup?.();
      startedRef.current = false;
    };
  }, [active]);

  useEffect(() => {
    controlsRef.current?.apply(light);
  }, [light, status]);

  useEffect(() => {
    controlsRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate, status]);

  const isLive = active && status === "ready";
  const presetInfo = LIGHT_PRESETS[light.preset];
  const luxNow = Math.round(presetInfo.lux * light.key);
  const thermal = kelvinHex(light.kelvin);
  const kelvinPct = ((light.kelvin - 2000) / 8000) * 100;

  // Dynamic optical relighting for poster preview when WASM/WebGL is not active
  const evExposure = Math.pow(2, light.ev) * (0.78 + light.key * 0.24);
  const keyOpacity = clamp(light.key * 0.34 * (1 - light.ibl * 0.14), 0.05, 0.62);

  const sliderProps = (val: number, min: number, max: number) => ({
    style: { "--p": `${((val - min) / (max - min)) * 100}%` } as CSSProperties,
  });

  return (
    <figure className={`bench ${isLive ? "is-live" : "is-poster"}`}>
      <div className="bench__viewport">
        <img
          className="bench__poster"
          src={asset("images/helmet-render.webp")}
          alt="Filament 官方运行时渲染的 FlightHelmet 飞行头盔：皮革缝线、护目镜与金属呼吸阀"
          width="1400"
          height="1000"
          decoding="async"
          style={{
            filter: `brightness(${clamp(evExposure, 0.45, 1.95).toFixed(2)}) contrast(1.05)`,
          }}
        />
        <div
          className="bench__lightwash bench__lightwash--key"
          aria-hidden="true"
          style={
            {
              background: `radial-gradient(62% 58% at ${36 - (light.azimuth / 180) * 22}% 32%, ${thermal}, transparent 72%)`,
              opacity: keyOpacity,
            } as CSSProperties
          }
        />
        <div
          className="bench__lightwash bench__lightwash--rim"
          aria-hidden="true"
          style={{
            opacity: clamp(light.ibl * 0.22 + Math.max(0, light.kelvin - 5500) / 9000, 0.04, 0.45),
          }}
        />

        <canvas
          ref={canvasRef}
          className={`bench__canvas${isLive ? " is-ready" : ""}`}
          tabIndex={0}
          role="img"
          aria-label="Filament 实时三维渲染：拖动旋转，滚轮缩放，方向键微调"
        />

        <div className="bench__hud" aria-hidden="true">
          <span className="bench__corner bench__corner--tl" />
          <span className="bench__corner bench__corner--tr" />
          <span className="bench__corner bench__corner--bl" />
          <span className="bench__corner bench__corner--br" />
          <div className="bench__hud-top">
            <span className="bench__mode-tag">
              <i aria-hidden="true" />
              {isLive
                ? "LIVE · FILAMENT WASM"
                : status === "loading"
                  ? "LOADING WASM"
                  : "PHYSICAL FRAME"}
            </span>
            <span className="bench__hud-tm">{light.toneMapping.replace("_", " ")}</span>
          </div>
          <div className="bench__hud-bottom">
            <span>{Math.round(light.kelvin)} K</span>
            <span>{(luxNow / 1000).toFixed(1)}k lx</span>
            <span>
              EV {light.ev >= 0 ? "+" : ""}
              {light.ev.toFixed(1)}
            </span>
            <span>94.7k tris</span>
          </div>
        </div>

        {!isLive && status !== "loading" && (
          <div className="bench__launch">
            <button
              type="button"
              className="bench__launch-btn"
              onClick={() => {
                setNoticeDismissed(false);
                setActive(true);
              }}
            >
              <span className="bench__launch-icon" aria-hidden="true" />
              <span>启动实时 3D</span>
              <small>WASM / {canWebGL2 ? "本地渲染" : "需 WebGL 2"}</small>
            </button>
          </div>
        )}

        {status === "loading" && (
          <div className="bench__loading" role="status" aria-live="polite">
            <span className="bench__spinner" aria-hidden="true" />
            <span>正在初始化官方渲染管线…</span>
            <small>首次加载约 5 MB · 模型与 IBL 同源加载</small>
          </div>
        )}

        {status === "error" && !noticeDismissed && (
          <div className="bench__toast" role="status">
            <span>当前浏览器未开启 WebGL 2，已切换为官方渲染帧光照预览。</span>
            <button type="button" onClick={() => setNoticeDismissed(true)} aria-label="关闭提示">
              知道了
            </button>
          </div>
        )}
      </div>

      <div className="bench__controls">
        <div className="bench__presets" role="group" aria-label="光源预设">
          {(Object.keys(LIGHT_PRESETS) as PresetId[]).map((key) => {
            const item = LIGHT_PRESETS[key];
            return (
              <button
                key={key}
                type="button"
                aria-pressed={light.preset === key}
                className={`bench-preset${light.preset === key ? " is-active" : ""}`}
                onClick={() => onPreset(key)}
              >
                <i aria-hidden="true" style={{ background: kelvinHex(item.kelvin) }} />
                <span>{item.label}</span>
                <small>{item.kelvin}K</small>
              </button>
            );
          })}
        </div>

        <div className="bench__sliders">
          <label className="bench-slider bench-slider--kelvin">
            <span className="bench-slider__top">
              <span>
                色温 <small>KELVIN</small>
              </span>
              <output>{Math.round(light.kelvin)} K</output>
            </span>
            <input
              type="range"
              min="2000"
              max="10000"
              step="50"
              value={light.kelvin}
              aria-label="色温（开尔文）"
              onChange={(e) => onChange({ kelvin: Number(e.target.value) })}
            />
            <span className="bench-slider__scale" aria-hidden="true">
              <span>2,000K 钨丝</span>
              <span>{kelvinPct.toFixed(0)}%</span>
              <span>10,000K 天光</span>
            </span>
          </label>

          <label className="bench-slider">
            <span className="bench-slider__top">
              <span>
                主光强度 <small>KEY</small>
              </span>
              <output>{luxNow.toLocaleString("en-US")} lx</output>
            </span>
            <input
              type="range"
              min="0.2"
              max="2.2"
              step="0.02"
              value={light.key}
              {...sliderProps(light.key, 0.2, 2.2)}
              onChange={(e) => onChange({ key: Number(e.target.value) })}
            />
          </label>

          <label className="bench-slider">
            <span className="bench-slider__top">
              <span>
                环境光 <small>IBL</small>
              </span>
              <output>{Math.round(light.ibl * 100)}%</output>
            </span>
            <input
              type="range"
              min="0"
              max="2"
              step="0.02"
              value={light.ibl}
              {...sliderProps(light.ibl, 0, 2)}
              onChange={(e) => onChange({ ibl: Number(e.target.value) })}
            />
          </label>

          <label className="bench-slider">
            <span className="bench-slider__top">
              <span>
                曝光补偿 <small>EXPOSURE</small>
              </span>
              <output>
                {light.ev >= 0 ? "+" : ""}
                {light.ev.toFixed(1)} EV
              </output>
            </span>
            <input
              type="range"
              min="-2"
              max="2"
              step="0.1"
              value={light.ev}
              {...sliderProps(light.ev, -2, 2)}
              onChange={(e) => onChange({ ev: Number(e.target.value) })}
            />
          </label>

          <label className="bench-slider">
            <span className="bench-slider__top">
              <span>
                主光方位 <small>AZIMUTH</small>
              </span>
              <output>
                {light.azimuth > 0 ? "+" : ""}
                {light.azimuth}°
              </output>
            </span>
            <input
              type="range"
              min="-180"
              max="180"
              step="5"
              value={light.azimuth}
              {...sliderProps(light.azimuth, -180, 180)}
              onChange={(e) => onChange({ azimuth: Number(e.target.value) })}
            />
          </label>

          <div className="bench-tm">
            <span className="bench-tm__label">色调映射 TONE MAP</span>
            <div className="bench-tm__pills" role="group" aria-label="色调映射算子">
              {TONE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={light.toneMapping === opt.id}
                  className={light.toneMapping === opt.id ? "is-active" : ""}
                  onClick={() => onChange({ toneMapping: opt.id })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="bench__footbar">
          <span className="bench__footbar-note">
            {isLive
              ? "实时拖拽旋转模型 · 滚轮或双指缩放 · 参数由 Filament 实机求解"
              : "拖动滑块预览色温与曝光联动 · 启用 WebGL 2 开启实时三维与着色器色调映射"}
          </span>
          <div className="bench__footbar-actions">
            {isLive && (
              <button
                type="button"
                aria-pressed={autoRotate}
                onClick={() => setAutoRotate((v) => !v)}
              >
                {autoRotate ? "自动旋转：开" : "自动旋转：关"}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onChange({ ...DEFAULT_LIGHT });
                controlsRef.current?.resetView();
              }}
            >
              复位参数
            </button>
          </div>
        </div>
      </div>
    </figure>
  );
}

function buildScene(
  F: FilamentModule,
  canvas: HTMLCanvasElement,
  meshUrl: string,
  iblUrl: string,
  initialLight: BenchLight,
  setStatus: (status: Status) => void,
  controlsRef: MutableRefObject<ViewerControls | null>,
): () => void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const initialRect = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, Math.round(initialRect.width * dpr));
  canvas.height = Math.max(1, Math.round(initialRect.height * dpr));

  const engine = F.Engine.create(canvas);
  const scene = engine.createScene();
  const renderer = engine.createRenderer();
  const swapChain = engine.createSwapChain();
  const view = engine.createView();
  const cameraEntity = F.EntityManager.get().create();
  const camera = engine.createCamera(cameraEntity);

  const ibl = engine.createIblFromKtx1(iblUrl);
  scene.setIndirectLight(ibl);
  scene.setSkybox(null);
  ibl.setIntensity(LIGHT_PRESETS[initialLight.preset].ibl);

  const sunEntity = F.EntityManager.get().create();
  new F.LightManager.Builder(F.LightManager$Type.SUN)
    .color(LIGHT_PRESETS[initialLight.preset].color)
    .intensity(LIGHT_PRESETS[initialLight.preset].intensity)
    .direction(LIGHT_PRESETS[initialLight.preset].direction)
    .castShadows(true)
    .build(engine, sunEntity);
  scene.addEntity(sunEntity);
  const lightManager = engine.getLightManager();
  const sunInstance = lightManager.getInstance(sunEntity);

  let currentTone: ToneMappingId = initialLight.toneMapping;
  let currentEv = initialLight.ev;
  let colorGrading = new F.ColorGrading.Builder()
    .toneMapping(F.ColorGrading$ToneMapping[currentTone] ?? F.ColorGrading$ToneMapping.ACES_LEGACY)
    .exposure(Math.pow(2, currentEv))
    .contrast(1.03)
    .build(engine);

  view.setCamera(camera);
  view.setScene(scene);
  view.setColorGrading(colorGrading);
  view.setPostProcessingEnabled(true);
  view.setAntiAliasing(F.View$AntiAliasing.FXAA);
  view.setBloomOptions({ strength: 0.2, enabled: true });
  renderer.setClearOptions({ clearColor: LIGHT_PRESETS[initialLight.preset].clear, clear: true });

  const loader = engine.createAssetLoader();
  const assetInstance = loader.createAsset(meshUrl);
  let resourceReady = false;
  let rootEntity: { getId(): number } | null = null;
  let disposed = false;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    canvas.width = width;
    canvas.height = height;
    view.setViewport([0, 0, width, height]);
    camera.setProjectionFov(30, width / height, 0.1, 20, F.Camera$Fov.VERTICAL);
  };

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  let yaw = 0.4;
  let pitch = 0.02;
  let zoom = 1.72;
  let targetYaw = yaw;
  let targetPitch = pitch;
  let targetZoom = zoom;
  let autoRotate = true;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let resumeAt = 0;
  let frame = 0;
  let visible = true;
  let current: BenchLight = { ...initialLight };

  const applyAll = (next: BenchLight) => {
    current = { ...next };
    const preset = LIGHT_PRESETS[current.preset];
    const az = (current.azimuth * Math.PI) / 180;
    const [dx, dy, dz] = preset.direction;
    const rx = dx * Math.cos(az) + dz * Math.sin(az);
    const rz = -dx * Math.sin(az) + dz * Math.cos(az);

    lightManager.setColor(sunInstance, kelvinToLinear(current.kelvin));
    lightManager.setIntensity(sunInstance, preset.intensity * current.key);
    lightManager.setDirection(sunInstance, [rx, dy, rz]);
    ibl.setIntensity(preset.ibl * current.ibl);
    renderer.setClearOptions({ clearColor: preset.clear, clear: true });

    if (current.toneMapping !== currentTone || Math.abs(current.ev - currentEv) > 0.001) {
      currentTone = current.toneMapping;
      currentEv = current.ev;
      try {
        const nextCg = new F.ColorGrading.Builder()
          .toneMapping(
            F.ColorGrading$ToneMapping[currentTone] ?? F.ColorGrading$ToneMapping.ACES_LEGACY,
          )
          .exposure(Math.pow(2, currentEv))
          .contrast(1.03)
          .build(engine);
        view.setColorGrading(nextCg);
        const oldCg = colorGrading;
        colorGrading = nextCg;
        try {
          oldCg.delete?.();
        } catch {
          // Wrapper already released by engine.
        }
      } catch {
        // Keep previous color grading if operator unavailable in build.
      }
    }
  };

  applyAll(initialLight);

  const updateCamera = () => {
    const horizontal = Math.sin(targetYaw) * zoom * Math.cos(targetPitch);
    const vertical = 0.01 + Math.sin(pitch) * zoom * 0.52;
    const depth = Math.cos(targetYaw) * zoom * Math.cos(targetPitch);
    camera.lookAt([horizontal, vertical, depth], [0, -0.06, 0], [0, 1, 0]);
  };

  const resetView = () => {
    targetYaw = 0.4;
    targetPitch = 0.02;
    targetZoom = 1.72;
    resumeAt = performance.now() + 1400;
  };

  controlsRef.current = {
    apply: applyAll,
    setAutoRotate: (value: boolean) => {
      autoRotate = value;
      if (value) resumeAt = performance.now() + 1200;
    },
    resetView,
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add("is-dragging");
  };

  const onPointerMove = (event: PointerEvent) => {
    if (!dragging) return;
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    targetYaw -= dx * 0.006;
    targetPitch = clamp(targetPitch + dy * 0.004, -0.2, 0.38);
    resumeAt = performance.now() + 2600;
  };

  const endDrag = (event: PointerEvent) => {
    dragging = false;
    canvas.classList.remove("is-dragging");
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    resumeAt = performance.now() + 2600;
  };

  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    targetZoom = clamp(targetZoom + event.deltaY * 0.0008, 1.38, 3.35);
    resumeAt = performance.now() + 2600;
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const key = event.key;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "-", "Home"].includes(key)) {
      event.preventDefault();
    }
    if (key === "ArrowLeft") targetYaw -= 0.14;
    if (key === "ArrowRight") targetYaw += 0.14;
    if (key === "ArrowUp") targetPitch = clamp(targetPitch + 0.08, -0.2, 0.38);
    if (key === "ArrowDown") targetPitch = clamp(targetPitch - 0.08, -0.2, 0.38);
    if (key === "+" || key === "=") targetZoom = clamp(targetZoom - 0.12, 1.38, 3.35);
    if (key === "-") targetZoom = clamp(targetZoom + 0.12, 1.38, 3.35);
    if (key === "Home") resetView();
    resumeAt = performance.now() + 2600;
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("keydown", onKeyDown);

  const resourceTimeout = window.setTimeout(() => {
    if (!disposed && !resourceReady) setStatus("error");
  }, 25000);

  assetInstance.loadResources(
    () => {
      if (disposed) return;
      window.clearTimeout(resourceTimeout);
      resourceReady = true;
      setStatus("ready");
    },
    () => {
      if (!disposed) setStatus("error");
    },
  );

  const render = () => {
    frame = 0;
    if (disposed || !visible) return;
    if (resourceReady && !rootEntity) {
      let entityProxy = assetInstance.popRenderable();
      while (entityProxy.getId() !== 0) {
        scene.addEntity(entityProxy);
        entityProxy.delete();
        entityProxy = assetInstance.popRenderable();
      }
      rootEntity = assetInstance.getRoot();
    }

    if (autoRotate && !dragging && performance.now() > resumeAt) targetYaw += 0.0018;
    yaw += (targetYaw - yaw) * 0.1;
    pitch += (targetPitch - pitch) * 0.1;
    zoom += (targetZoom - zoom) * 0.1;
    updateCamera();

    if (rootEntity) {
      const transformManager = engine.getTransformManager();
      const instance = transformManager.getInstance(rootEntity);
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      transformManager.setTransform(instance, [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
      instance.delete();
    }

    if (renderer.beginFrame(swapChain)) {
      renderer.renderView(view);
      renderer.endFrame();
    }
    engine.execute();
    frame = requestAnimationFrame(render);
  };

  const startRendering = () => {
    if (!frame && !disposed) frame = requestAnimationFrame(render);
  };

  const visibilityObserver = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      if (visible) startRendering();
    },
    { threshold: 0.01 },
  );
  visibilityObserver.observe(canvas);
  startRendering();

  return () => {
    disposed = true;
    window.clearTimeout(resourceTimeout);
    cancelAnimationFrame(frame);
    observer.disconnect();
    visibilityObserver.disconnect();
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerup", endDrag);
    canvas.removeEventListener("pointercancel", endDrag);
    canvas.removeEventListener("wheel", onWheel);
    canvas.removeEventListener("keydown", onKeyDown);
    controlsRef.current = null;
    try {
      F.Engine.destroy(engine);
    } catch {
      // Engine already torn down.
    }
  };
}
