import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ILLUMINANTS,
  TONE_OPERATOR_MAP,
  clamp,
  computeEv100,
  evToGain,
  kelvinToHex,
  kelvinToLinear,
  type OpticalLightState,
} from "../lib/optics";
import { asset } from "../lib/site";

type Status = "idle" | "loading" | "ready" | "error";
type FilamentModule = Record<string, any>;

type ViewerControls = {
  apply: (s: OpticalLightState) => void;
  setAutoRotate: (value: boolean) => void;
  resetView: () => void;
};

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

const GONIOMETER_TICKS = Array.from({ length: 24 }, (_, i) => i * 15);

type Props = {
  light: OpticalLightState;
  onChange: (patch: Partial<OpticalLightState>) => void;
  autoRotate: boolean;
  onToggleAutoRotate: () => void;
  resetSignal: number;
};

export function FilamentStage3D({ light, onChange, autoRotate, resetSignal }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controlsRef = useRef<ViewerControls | null>(null);
  const startedRef = useRef(false);
  const draggingLightRef = useRef(false);
  const [draggingHandle, setDraggingHandle] = useState(false);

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

  useEffect(() => {
    if (resetSignal > 0) controlsRef.current?.resetView();
  }, [resetSignal]);

  const updateAzimuthFromPointer = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const deg = Math.round((Math.atan2(clientX - cx, -(clientY - cy)) * 180) / Math.PI);
    const snapped = clamp(deg, -180, 180);
    onChange({ azimuth: snapped });
  };

  const onHandlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    event.preventDefault();
    draggingLightRef.current = true;
    setDraggingHandle(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    updateAzimuthFromPointer(event.clientX, event.clientY);
  };

  const onHandlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!draggingLightRef.current) return;
    event.stopPropagation();
    updateAzimuthFromPointer(event.clientX, event.clientY);
  };

  const onHandlePointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!draggingLightRef.current) return;
    draggingLightRef.current = false;
    setDraggingHandle(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const onHandleKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault();
      onChange({ azimuth: light.azimuth >= 175 ? -180 : light.azimuth + 10 });
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault();
      onChange({ azimuth: light.azimuth <= -175 ? 180 : light.azimuth - 10 });
    } else if (event.key === "Home") {
      event.preventDefault();
      onChange({ azimuth: 0 });
    }
  };

  const isLive = active && status === "ready";
  const color = kelvinToHex(light.kelvin);
  const rad = (light.azimuth * Math.PI) / 180;
  const handleX = 50 + Math.sin(rad) * 41.5;
  const handleY = 50 - Math.cos(rad) * 41.5;

  const ev100 = computeEv100(light.aperture, light.shutterDenom, light.iso);
  const gain = evToGain(ev100, 9.0);
  const posterBrightness = clamp(0.65 + gain * 0.34 * light.keyIntensity, 0.42, 1.75);
  const keySpotX = 50 + Math.sin(rad) * 34;
  const keySpotY = 48 - Math.cos(rad) * 32;
  const displayDeg = ((Math.round(light.azimuth) % 360) + 360) % 360;

  return (
    <figure className={`goniometer${isLive ? " is-live" : " is-poster"}`}>
      <div
        ref={stageRef}
        className="goniometer__stage"
        style={
          {
            "--lamp-color": color,
          } as CSSProperties
        }
      >
        {/* Ambient tungsten pool cast behind the helmet */}
        <div
          className="goniometer__halo"
          aria-hidden="true"
          style={{
            background: `radial-gradient(52% 52% at ${keySpotX}% ${keySpotY}%, ${color}, transparent 72%)`,
            opacity: clamp(0.14 + light.keyIntensity * 0.14, 0.08, 0.36),
          }}
        />

        {/* Circular obsidian aperture housing the specimen */}
        <div className="goniometer__well">
          <img
            className="goniometer__poster"
            src={asset("images/helmet-render.webp")}
            alt="Filament 物理渲染的 FlightHelmet 飞行头盔：皮革缝线、护目镜与金属呼吸阀"
            width="1400"
            height="1000"
            decoding="async"
            style={{
              filter: `brightness(${posterBrightness.toFixed(2)}) contrast(1.06)`,
            }}
          />
          <div
            className="goniometer__keywash"
            aria-hidden="true"
            style={{
              background: `radial-gradient(54% 52% at ${keySpotX}% ${keySpotY}%, ${color}, transparent 74%)`,
              opacity: clamp(light.keyIntensity * 0.36, 0.06, 0.56),
            }}
          />
          <div
            className="goniometer__iblwash"
            aria-hidden="true"
            style={{
              background: `radial-gradient(55% 48% at ${100 - keySpotX}% ${100 - keySpotY}%, rgba(244,238,228,0.22), transparent 76%)`,
              opacity: clamp(light.iblIntensity * 0.42, 0.05, 0.55),
            }}
          />
          <canvas
            ref={canvasRef}
            id="filament-hero-canvas"
            className={`goniometer__canvas${isLive ? " is-ready" : ""}`}
            tabIndex={0}
            role="img"
            aria-label="Filament 实时三维渲染视口：拖动旋转头盔，滚轮缩放，方向键微调"
          />
          <div className="goniometer__vignette" aria-hidden="true" />
        </div>

        {/* Etched goniometer ring SVG with 15° tick marks and live beam ray */}
        <svg className="goniometer__dial" viewBox="0 0 400 400" aria-hidden="true">
          <circle
            cx="200"
            cy="200"
            r="166"
            fill="none"
            stroke="rgba(244,238,228,0.16)"
            strokeWidth="1"
          />
          <circle
            cx="200"
            cy="200"
            r="154"
            fill="none"
            stroke="rgba(244,238,228,0.06)"
            strokeWidth="1"
            strokeDasharray="2 6"
          />

          {/* Directional tungsten beam ray from orbiting handle to center */}
          <line
            x1={200 + Math.sin(rad) * 166}
            y1={200 - Math.cos(rad) * 166}
            x2={200 + Math.sin(rad) * 78}
            y2={200 - Math.cos(rad) * 78}
            stroke={color}
            strokeOpacity="0.48"
            strokeWidth="1.2"
            strokeDasharray="3 4"
          />

          {GONIOMETER_TICKS.map((deg) => {
            const major = deg % 90 === 0;
            const medium = deg % 45 === 0 && !major;
            const rOuter = 166;
            const rInner = major ? 154 : medium ? 159 : 162;
            const a = (deg * Math.PI) / 180;
            return (
              <line
                key={deg}
                x1={200 + Math.sin(a) * rInner}
                y1={200 - Math.cos(a) * rInner}
                x2={200 + Math.sin(a) * rOuter}
                y2={200 - Math.cos(a) * rOuter}
                stroke={major ? "rgba(244,238,228,0.48)" : "rgba(244,238,228,0.18)"}
                strokeWidth={major ? 1.4 : 1}
              />
            );
          })}

          <text x="200" y="20" textAnchor="middle" className="goniometer__deg">
            0°
          </text>
          <text x="380" y="203.5" textAnchor="middle" className="goniometer__deg">
            90°
          </text>
          <text x="200" y="388" textAnchor="middle" className="goniometer__deg">
            180°
          </text>
          <text x="20" y="203.5" textAnchor="middle" className="goniometer__deg">
            270°
          </text>
        </svg>

        {/* Interactive orbiting tungsten filament handle */}
        <button
          type="button"
          id="goniometer-lamp-handle"
          className={`goniometer__handle${draggingHandle ? " is-dragging" : ""}`}
          style={{
            left: `${handleX}%`,
            top: `${handleY}%`,
          }}
          aria-label={`主光方位 ${displayDeg} 度，拖动或使用左右方向键环绕调节光源`}
          onPointerDown={onHandlePointerDown}
          onPointerMove={onHandlePointerMove}
          onPointerUp={onHandlePointerUp}
          onPointerCancel={onHandlePointerUp}
          onKeyDown={onHandleKeyDown}
        >
          <span
            className="goniometer__handle-core"
            style={{
              background: color,
              boxShadow: `0 0 14px ${color}, 0 0 28px ${color}`,
            }}
            aria-hidden="true"
          />
          <span className="goniometer__handle-tag" aria-hidden="true">
            {displayDeg}°
          </span>
        </button>

        {/* Launch / Loading / Status subtle badge */}
        <div className="goniometer__status">
          {isLive ? (
            <span className="stage-pill is-live">
              <i aria-hidden="true" />
              LIVE · FILAMENT WASM
            </span>
          ) : status === "loading" ? (
            <span className="stage-pill is-loading" role="status" aria-live="polite">
              <i aria-hidden="true" />
              正在载入 WASM 管线…
            </span>
          ) : (
            <button
              type="button"
              id="launch-filament-wasm"
              className="stage-launch"
              onClick={() => {
                setNoticeDismissed(false);
                setActive(true);
              }}
            >
              <i aria-hidden="true" />
              <span>启动实时 3D</span>
              <small>{canWebGL2 ? "WASM" : "需 WebGL2"}</small>
            </button>
          )}
        </div>

        {status === "error" && !noticeDismissed && (
          <div className="goniometer__toast" role="status">
            <span>当前环境无法启动 WebGL 2，已切换为实时光照响应预览帧。</span>
            <button type="button" onClick={() => setNoticeDismissed(true)} aria-label="关闭提示">
              知道了
            </button>
          </div>
        )}
      </div>

      <figcaption className="goniometer__caption">
        <span>拖动圆环光点旋转主光方位</span>
        <span aria-hidden="true">·</span>
        <span>FlightHelmet · 94,722 tris</span>
        <span aria-hidden="true">·</span>
        <span>{TONE_OPERATOR_MAP[light.toneMapping].name}</span>
      </figcaption>
    </figure>
  );
}

function resolveToneEnum(F: FilamentModule, toneId: OpticalLightState["toneMapping"]) {
  const tm = F.ColorGrading$ToneMapping;
  if (!tm) return undefined;
  const key = TONE_OPERATOR_MAP[toneId]?.wasmKey ?? "ACES";
  return tm[key] ?? tm.ACES ?? tm.ACES_LEGACY;
}

function buildScene(
  F: FilamentModule,
  canvas: HTMLCanvasElement,
  meshUrl: string,
  iblUrl: string,
  initialLight: OpticalLightState,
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

  const preset0 = ILLUMINANTS[initialLight.preset];
  ibl.setIntensity(preset0.ibl * initialLight.iblIntensity);

  const sunEntity = F.EntityManager.get().create();
  new F.LightManager.Builder(F.LightManager$Type.SUN)
    .color(kelvinToLinear(initialLight.kelvin))
    .intensity(preset0.lux * initialLight.keyIntensity)
    .direction(preset0.direction)
    .castShadows(true)
    .build(engine, sunEntity);
  scene.addEntity(sunEntity);
  const lightManager = engine.getLightManager();
  const sunInstance = lightManager.getInstance(sunEntity);

  let currentTone = initialLight.toneMapping;
  let currentEv100 = computeEv100(
    initialLight.aperture,
    initialLight.shutterDenom,
    initialLight.iso,
  );

  let colorGrading = new F.ColorGrading.Builder()
    .toneMapping(resolveToneEnum(F, currentTone))
    .exposure(evToGain(currentEv100, 9.0))
    .contrast(1.04)
    .build(engine);

  view.setCamera(camera);
  view.setScene(scene);
  view.setColorGrading(colorGrading);
  view.setPostProcessingEnabled(true);
  view.setAntiAliasing(F.View$AntiAliasing.FXAA);
  view.setBloomOptions({ strength: 0.22, enabled: true });
  renderer.setClearOptions({ clearColor: [0.0024, 0.0022, 0.0022, 1], clear: true });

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
    camera.setProjectionFov(28, width / height, 0.1, 20, F.Camera$Fov.VERTICAL);
  };

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  let yaw = 0.36;
  let pitch = 0.04;
  let zoom = 1.66;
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

  const applyAll = (next: OpticalLightState) => {
    const preset = ILLUMINANTS[next.preset];
    const az = (next.azimuth * Math.PI) / 180;
    const dx = -Math.sin(az) * 0.72;
    const dy = -0.62;
    const dz = Math.cos(az) * 0.56 - 0.18;
    const len = Math.hypot(dx, dy, dz) || 1;

    lightManager.setColor(sunInstance, kelvinToLinear(next.kelvin));
    lightManager.setIntensity(sunInstance, preset.lux * next.keyIntensity);
    lightManager.setDirection(sunInstance, [dx / len, dy / len, dz / len]);
    ibl.setIntensity(preset.ibl * next.iblIntensity);
    renderer.setClearOptions({ clearColor: [0.0024, 0.0022, 0.0022, 1], clear: true });

    const nextEv100 = computeEv100(next.aperture, next.shutterDenom, next.iso);
    if (next.toneMapping !== currentTone || Math.abs(nextEv100 - currentEv100) > 0.02) {
      currentTone = next.toneMapping;
      currentEv100 = nextEv100;
      try {
        const nextCg = new F.ColorGrading.Builder()
          .toneMapping(resolveToneEnum(F, currentTone))
          .exposure(clamp(evToGain(currentEv100, 9.0), 0.18, 4.5))
          .contrast(1.04)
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
        // Keep previous color grading if operator unsupported in build.
      }
    }
  };

  applyAll(initialLight);

  const updateCamera = () => {
    const horizontal = Math.sin(targetYaw) * zoom * Math.cos(targetPitch);
    const vertical = 0.02 + Math.sin(pitch) * zoom * 0.48;
    const depth = Math.cos(targetYaw) * zoom * Math.cos(targetPitch);
    camera.lookAt([horizontal, vertical, depth], [0, -0.05, 0], [0, 1, 0]);
  };

  const resetView = () => {
    targetYaw = 0.36;
    targetPitch = 0.04;
    targetZoom = 1.66;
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
    targetPitch = clamp(targetPitch + dy * 0.004, -0.22, 0.42);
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
    targetZoom = clamp(targetZoom + event.deltaY * 0.0008, 1.35, 3.2);
    resumeAt = performance.now() + 2600;
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const key = event.key;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "-", "Home"].includes(key)) {
      event.preventDefault();
    }
    if (key === "ArrowLeft") targetYaw -= 0.14;
    if (key === "ArrowRight") targetYaw += 0.14;
    if (key === "ArrowUp") targetPitch = clamp(targetPitch + 0.08, -0.22, 0.42);
    if (key === "ArrowDown") targetPitch = clamp(targetPitch - 0.08, -0.22, 0.42);
    if (key === "+" || key === "=") targetZoom = clamp(targetZoom - 0.12, 1.35, 3.2);
    if (key === "-") targetZoom = clamp(targetZoom + 0.12, 1.35, 3.2);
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
