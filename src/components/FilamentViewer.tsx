import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { asset } from "../lib/site";

type PresetId = "daylight" | "tungsten" | "studio";
type Status = "idle" | "loading" | "ready" | "error";

type FilamentModule = Record<string, any>;

type LightMix = {
  key: number;
  ibl: number;
  kelvin: number;
};

type ViewerControls = {
  applyPreset: (preset: PresetId) => void;
  setMix: (mix: LightMix) => void;
  setAutoRotate: (value: boolean) => void;
  reset: () => void;
};

const DEFAULT_MIX: LightMix = { key: 1, ibl: 1, kelvin: (5600 - 2700) / 3800 };

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Approximate black-body colour, returned as linear RGB for Filament. */
function kelvinToLinear(kelvin: number): [number, number, number] {
  const t = kelvin / 100;
  const r = t <= 66 ? 255 : 329.7 * (t - 60) ** -0.1332;
  const g =
    t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * (t - 60) ** -0.0755;
  const b = t >= 66 ? 255 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const toLinear = (channel: number) => {
    const c = clamp01(channel / 255);
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [toLinear(r), toLinear(g), toLinear(b)];
}

declare global {
  interface Window {
    Filament?: FilamentModule;
  }
}

const presets: Record<
  PresetId,
  {
    label: string;
    color: [number, number, number];
    kelvin: number;
    direction: [number, number, number];
    intensity: number;
    ibl: number;
    clear: [number, number, number, number];
  }
> = {
  daylight: {
    label: "日光",
    color: [1, 0.93, 0.82],
    kelvin: 5600,
    direction: [-0.35, -0.82, -0.45],
    intensity: 108000,
    ibl: 30000,
    clear: [0.024, 0.021, 0.018, 1],
  },
  tungsten: {
    label: "钨丝",
    color: [1, 0.68, 0.4],
    kelvin: 3200,
    direction: [0.5, -0.72, -0.32],
    intensity: 92000,
    ibl: 24000,
    clear: [0.025, 0.019, 0.016, 1],
  },
  studio: {
    label: "棚拍",
    color: [1, 0.97, 0.92],
    kelvin: 4300,
    direction: [-0.18, -0.55, -0.82],
    intensity: 145000,
    ibl: 38000,
    clear: [0.018, 0.017, 0.016, 1],
  },
};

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

/**
 * The IBL is 2 MB uncompressed and GitHub Pages does not compress .ktx files.
 * Serve the precompressed copy while Filament requests the canonical URL.
 */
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

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function FilamentViewer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controlsRef = useRef<ViewerControls | null>(null);
  const startedRef = useRef(false);
  const [active, setActive] = useState(() => {
    if (typeof window === "undefined") return false;
    return (
      window.matchMedia("(min-width: 900px)").matches &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  });
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [preset, setPreset] = useState<PresetId>("daylight");
  const [mix, setMix] = useState<LightMix>(DEFAULT_MIX);
  const [autoRotate, setAutoRotate] = useState(true);

  useEffect(() => {
    if (!active || startedRef.current) return;
    startedRef.current = true;
    setStatus("loading");

    let disposed = false;
    let cleanup: (() => void) | null = null;

    const boot = async () => {
      try {
        if (!supportsWebGL2()) {
          throw new Error("当前浏览器未提供 WebGL 2");
        }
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

        // Filament.init replaces the global module object once the exports are ready.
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
        cleanup = buildScene(
          readyF,
          canvas,
          meshUrl,
          iblUrl,
          setStatus,
          setErrorMessage,
          controlsRef,
        );
      } catch (error) {
        if (disposed) return;
        console.error("Filament boot failed", error);
        setErrorMessage(
          error instanceof Error && error.message.includes("WebGL 2")
            ? "当前浏览器没有提供 WebGL 2，实时画面无法启动。"
            : "运行时没有在当前网络完成加载。可以重新加载页面，或查看官方 Web 示例。",
        );
        setStatus("error");
      }
    };

    void boot();

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [active]);

  useEffect(() => {
    controlsRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  useEffect(() => {
    controlsRef.current?.applyPreset(preset);
  }, [preset]);

  useEffect(() => {
    if (status === "ready") controlsRef.current?.setMix(mix);
  }, [mix, status]);

  const updateMix = (patch: Partial<LightMix>) => {
    setMix((current) => ({ ...current, ...patch }));
  };

  const resetLight = () => {
    setPreset("daylight");
    setMix(DEFAULT_MIX);
    controlsRef.current?.reset();
  };

  return (
    <figure className={`viewer viewer--${status}`}>
      <div className="viewer__frame">
        <img
          className="viewer__poster"
          src={asset("images/helmet-render.webp")}
          alt="Filament 实时渲染的 FlightHelmet 飞行头盔，皮革、护目镜与木质底座"
          width="1400"
          height="1000"
          loading="eager"
          decoding="async"
        />
        <div className="viewer__vignette" aria-hidden="true" />
        <canvas
          ref={canvasRef}
          className={`viewer__canvas${status === "ready" ? " is-ready" : ""}`}
          tabIndex={0}
          role="img"
          aria-label="可交互的 Filament 实时渲染画面。拖动旋转，滚轮缩放，方向键微调。"
        />

        <div className="viewer__hint viewer__hint--overlay">
          <span>DRAG TO ROTATE</span>
          <span>SCROLL TO ZOOM</span>
        </div>

        {!active && (
          <button className="viewer__start" type="button" onClick={() => setActive(true)}>
            <span className="viewer__start-mark" aria-hidden="true">
              <span />
            </span>
            <span className="viewer__start-label">启动实时渲染</span>
            <span className="viewer__start-meta">FILAMENT 1.82.0 / WASM</span>
          </button>
        )}

        {active && status === "loading" && (
          <div className="viewer__loading" role="status" aria-live="polite">
            <span className="viewer__spinner" aria-hidden="true" />
            <span>正在装载运行时</span>
            <small>首次加载约 5 MB，之后会使用浏览器缓存</small>
          </div>
        )}

        {status === "error" && (
          <div className="viewer__error" role="status">
            <span className="mono-label">RENDER FALLBACK</span>
            <strong>实时预览未就绪</strong>
            <p>{errorMessage || "当前环境无法启动实时画面。"}</p>
            <div className="viewer__error-actions">
              <button type="button" onClick={() => window.location.reload()}>
                重新加载
              </button>
              <a href="https://google.github.io/filament/web/" target="_blank" rel="noreferrer">
                官方 Web 示例
              </a>
            </div>
          </div>
        )}
      </div>

      <div className="viewer__console">
        <div className="viewer__console-head">
          <span className="mono-label">LIGHT BENCH / CONTROL</span>
          <span className="mono-label">{status === "ready" ? "LIVE / 60 FPS" : "STANDBY"}</span>
        </div>

        <div className="viewer__console-grid">
          <div className="viewer__source">
            <span className="control-label">LIGHT SOURCE</span>
            <div className="segmented segmented--light" role="group" aria-label="切换光照">
              {(Object.keys(presets) as PresetId[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  className={preset === key ? "is-active" : ""}
                  aria-pressed={preset === key}
                  onClick={() => {
                    setPreset(key);
                    setMix((value) => ({ ...value, kelvin: (presets[key].kelvin - 2700) / 3800 }));
                  }}
                  disabled={status !== "ready"}
                >
                  {presets[key].label}
                </button>
              ))}
            </div>
          </div>

          <div className="viewer__sliders">
            <label className="light-slider">
              <span>
                <span>KEY / 主光</span>
                <output>{Math.round(mix.key * 100)}%</output>
              </span>
              <input
                type="range"
                min="0.2"
                max="2"
                step="0.01"
                value={mix.key}
                onChange={(event) => updateMix({ key: Number(event.target.value) })}
                disabled={status !== "ready"}
              />
            </label>
            <label className="light-slider">
              <span>
                <span>IBL / 环境</span>
                <output>{Math.round(mix.ibl * 100)}%</output>
              </span>
              <input
                type="range"
                min="0"
                max="2"
                step="0.01"
                value={mix.ibl}
                onChange={(event) => updateMix({ ibl: Number(event.target.value) })}
                disabled={status !== "ready"}
              />
            </label>
            <label className="light-slider">
              <span>
                <span>KELVIN / 色温</span>
                <output>{Math.round(2700 + mix.kelvin * 3800)}K</output>
              </span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                aria-label="灯光色温"
                value={mix.kelvin}
                onChange={(event) => updateMix({ kelvin: Number(event.target.value) })}
                disabled={status !== "ready"}
              />
            </label>
          </div>

          <div className="viewer__console-actions">
            <button
              className="icon-button"
              type="button"
              onClick={() => setAutoRotate((value) => !value)}
              aria-pressed={autoRotate}
              aria-label={autoRotate ? "暂停自动旋转" : "开始自动旋转"}
              disabled={status !== "ready"}
            >
              <span className={`icon-pause${autoRotate ? " is-on" : ""}`} aria-hidden="true" />
            </button>
            <button
              className="icon-button"
              type="button"
              onClick={resetLight}
              aria-label="复位灯光与视角"
              disabled={status !== "ready"}
            >
              <span className="icon-reset" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <figcaption className="viewer__caption">
        <span>FLIGHT HELMET / 94,722 TRIANGLES</span>
        <span>浏览器本地渲染 · 无视频 · 无预录</span>
      </figcaption>
    </figure>
  );
}

function buildScene(
  F: FilamentModule,
  canvas: HTMLCanvasElement,
  meshUrl: string,
  iblUrl: string,
  setStatus: (status: Status) => void,
  setErrorMessage: (message: string) => void,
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
  ibl.setIntensity(presets.daylight.ibl);

  const sunEntity = F.EntityManager.get().create();
  new F.LightManager.Builder(F.LightManager$Type.SUN)
    .color(presets.daylight.color)
    .intensity(presets.daylight.intensity)
    .direction(presets.daylight.direction)
    .castShadows(true)
    .build(engine, sunEntity);
  scene.addEntity(sunEntity);
  const lightManager = engine.getLightManager();
  const sunInstance = lightManager.getInstance(sunEntity);

  const colorGrading = new F.ColorGrading.Builder()
    .toneMapping(F.ColorGrading$ToneMapping.ACES_LEGACY)
    .exposure(1.0)
    .contrast(1.02)
    .build(engine);

  view.setCamera(camera);
  view.setScene(scene);
  view.setColorGrading(colorGrading);
  view.setPostProcessingEnabled(true);
  view.setAntiAliasing(F.View$AntiAliasing.FXAA);
  view.setBloomOptions({ strength: 0.22, enabled: true });
  renderer.setClearOptions({ clearColor: presets.daylight.clear, clear: true });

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
  let currentPreset = presets.daylight;
  let currentMix: LightMix = { ...DEFAULT_MIX };

  const applyLighting = () => {
    lightManager.setColor(sunInstance, kelvinToLinear(2700 + currentMix.kelvin * 3800));
    lightManager.setIntensity(sunInstance, currentPreset.intensity * currentMix.key);
    lightManager.setDirection(sunInstance, currentPreset.direction);
    ibl.setIntensity(currentPreset.ibl * currentMix.ibl);
    renderer.setClearOptions({ clearColor: currentPreset.clear, clear: true });
  };

  applyLighting();

  const updateCamera = () => {
    const horizontal = Math.sin(targetYaw) * zoom * Math.cos(targetPitch);
    const vertical = 0.01 + Math.sin(pitch) * zoom * 0.52;
    const depth = Math.cos(targetYaw) * zoom * Math.cos(targetPitch);
    camera.lookAt([horizontal, vertical, depth], [0, -0.06, 0], [0, 1, 0]);
  };

  const reset = () => {
    targetYaw = 0.4;
    targetPitch = 0.02;
    targetZoom = 1.72;
    resumeAt = performance.now() + 1400;
  };

  controlsRef.current = {
    applyPreset: (id: PresetId) => {
      currentPreset = presets[id];
      applyLighting();
    },
    setMix: (next: LightMix) => {
      currentMix = { ...next };
      applyLighting();
    },
    setAutoRotate: (value: boolean) => {
      autoRotate = value;
      if (value) resumeAt = performance.now() + 1200;
    },
    reset,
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
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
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
    if (key === "Home") reset();
    resumeAt = performance.now() + 2600;
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("keydown", onKeyDown);

  const resourceTimeout = window.setTimeout(() => {
    if (!disposed && !resourceReady) {
      setErrorMessage("模型资源加载超时，请刷新页面重试。");
      setStatus("error");
    }
  }, 25000);

  assetInstance.loadResources(
    () => {
      if (disposed) return;
      window.clearTimeout(resourceTimeout);
      resourceReady = true;
      setStatus("ready");
    },
    () => undefined,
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

    if (autoRotate && !dragging && performance.now() > resumeAt) {
      targetYaw += 0.0018;
    }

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
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "渲染资源释放失败");
    }
  };
}
