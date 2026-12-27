import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  APERTURE_STOPS,
  ISO_STOPS,
  SHUTTER_DENOMS,
  TONE_OPERATOR_MAP,
  applyToneMapRgb,
  clamp,
  computeEv100,
  evToGain,
  evalToneCurveLuma,
  srgbToLinear,
  type OpticalLightState,
  type ToneOperatorId,
} from "../lib/optics";
import { asset } from "../lib/site";

type HdrBuffer = {
  width: number;
  height: number;
  data: Float32Array;
};

type StageId = "brdf" | "cluster" | "shadow" | "tonemap";

const PIPELINE_STAGES: Array<{
  id: StageId;
  index: string;
  title: string;
  en: string;
  detail: string;
  specs: Array<[string, string]>;
}> = [
  {
    id: "brdf",
    index: "01",
    title: "微表面 BRDF 求解",
    en: "COOK-TORRANCE GGX",
    detail:
      "片元着色器在线性 HDR 空间计算法线分布 D、几何遮蔽 G 与 Fresnel F0，把金属度、粗糙度与清漆等物理参数翻译为能量守恒的反射分布。",
    specs: [
      ["核心模型", "lit / cloth / subsurface"],
      ["基准反射率", "电介质 F0 = 0.04 · 金属取 albedo"],
    ],
  },
  {
    id: "cluster",
    index: "02",
    title: "3D Frustum 聚类光照",
    en: "CLUSTERED FORWARD",
    detail:
      "视锥体被划分为三维体素簇，CPU 预计算每个簇命中的局部光源索引列表。前向渲染既保住了 MSAA 与半透明正确性，又让数百盏壁灯在移动端同屏运行。",
    specs: [
      ["复杂度", "O(局部簇光源) 而非 O(像素 × 全场景灯)"],
      ["物理单位", "照度 lux / 光强 cd / 光通量 lm"],
    ],
  },
  {
    id: "shadow",
    index: "03",
    title: "阴影与预过滤 IBL",
    en: "VSM / PCSS + KTX",
    detail:
      "主光支持级联阴影、PCF、PCSS 与 VSM 方差阴影，配合 SSAO 补全接触暗部；环境光由球谐漫射 irradiance 与 mip 分层预过滤立方体贴图共同提供。",
    specs: [
      ["阴影变体", "PCF / DPCF / PCSS / EVSM"],
      ["环境贴图", "SH 球谐 + Prefiltered KTX"],
    ],
  },
  {
    id: "tonemap",
    index: "04",
    title: "物理曝光与色调映射",
    en: "CAMERA & COLOR GRADING",
    detail:
      "由真实相机参数算出 EV100 曝光系数，再经 Bloom、色域映射与色调映射曲线（AgX、ACES、PBR Neutral、GT7）把数万 lux 的 HDR 能量柔和压进 sRGB / Display P3。",
    specs: [
      ["曝光参数", "Aperture · Shutter · ISO"],
      ["色域管线", "Linear Rec.709 → Display"],
    ],
  },
];

const LEFT_CHOICES: Array<{ id: ToneOperatorId; label: string }> = [
  { id: "LINEAR", label: "Linear 线性" },
  { id: "ACES", label: "ACES" },
  { id: "DISPLAY_RANGE", label: "Display Range 伪彩" },
];

const RIGHT_CHOICES: ToneOperatorId[] = [
  "AGX",
  "ACES",
  "PBR_NEUTRAL",
  "GT7",
  "FILMIC",
  "DISPLAY_RANGE",
];

function renderToneLayer(hdr: HdrBuffer, op: ToneOperatorId, gain: number): Uint8ClampedArray {
  const { width, height, data } = hdr;
  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 0, p = 0; i < data.length; i += 3, p += 4) {
    const [r, g, b] = applyToneMapRgb(data[i] * gain, data[i + 1] * gain, data[i + 2] * gain, op);
    out[p] = r;
    out[p + 1] = g;
    out[p + 2] = b;
    out[p + 3] = 255;
  }
  return out;
}

function buildCurvePath(
  op: ToneOperatorId,
  evMin: number,
  evMax: number,
  w: number,
  h: number,
): string {
  const steps = 64;
  const padX = 16;
  const padY = 14;
  const iw = w - padX * 2;
  const ih = h - padY * 2;
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ev = evMin + t * (evMax - evMin);
    const linearX = Math.pow(2, ev);
    const yVal = evalToneCurveLuma(linearX, op);
    const x = padX + t * iw;
    const y = padY + (1 - yVal) * ih;
    pts.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return pts.join(" ");
}

type Props = {
  light: OpticalLightState;
  onChange: (patch: Partial<OpticalLightState>) => void;
};

export function OpticalCameraLab({ light, onChange }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const leftBufRef = useRef<Uint8ClampedArray | null>(null);
  const rightBufRef = useRef<Uint8ClampedArray | null>(null);
  const compositeRef = useRef<ImageData | null>(null);

  const [hdr, setHdr] = useState<HdrBuffer | null>(null);
  const [leftOp, setLeftOp] = useState<ToneOperatorId>("LINEAR");
  const [splitPct, setSplitPct] = useState(46);
  const [activeStage, setActiveStage] = useState<StageId>("tonemap");

  const ev100 = computeEv100(light.aperture, light.shutterDenom, light.iso);
  const gain = evToGain(ev100, 9.0);
  const rightOp = light.toneMapping;

  // Load Bistro facade image once and lift highlights into a synthetic linear HDR buffer
  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.src = asset("images/bistro-facade.webp");
    img.onload = () => {
      if (cancelled) return;
      const maxW = 900;
      const scale = Math.min(1, maxW / img.naturalWidth);
      const width = Math.max(1, Math.round(img.naturalWidth * scale));
      const height = Math.max(1, Math.round(img.naturalHeight * scale));
      const off = document.createElement("canvas");
      off.width = width;
      off.height = height;
      const ctx = off.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, width, height);
      const px = ctx.getImageData(0, 0, width, height).data;
      const data = new Float32Array(width * height * 3);
      for (let i = 0, j = 0; i < px.length; i += 4, j += 3) {
        const sr = px[i] / 255;
        const sg = px[i + 1] / 255;
        const sb = px[i + 2] / 255;
        let lr = srgbToLinear(sr);
        let lg = srgbToLinear(sg);
        let lb = srgbToLinear(sb);
        // Expand bright lantern / highlight regions to ~6.5x linear HDR energy
        const luma = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
        if (luma > 0.35) {
          const boost = 1 + Math.pow((luma - 0.35) / 0.65, 2.2) * 5.8;
          lr *= boost;
          lg *= boost;
          lb *= boost;
        } else {
          // Slight expansion so dark tones feel cinematic rather than crushed
          lr *= 1.15;
          lg *= 1.15;
          lb *= 1.15;
        }
        data[j] = lr;
        data[j + 1] = lg;
        data[j + 2] = lb;
      }
      setHdr({ width, height, data });
    };
    return () => {
      cancelled = true;
    };
  }, []);

  const drawComposite = (pct: number) => {
    const canvas = canvasRef.current;
    const leftBuf = leftBufRef.current;
    const rightBuf = rightBufRef.current;
    if (!canvas || !hdr || !leftBuf || !rightBuf) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { width, height } = hdr;
    if (!compositeRef.current || compositeRef.current.width !== width) {
      compositeRef.current = ctx.createImageData(width, height);
    }
    const comp = compositeRef.current;
    const dst = comp.data;
    const splitX = Math.round((pct / 100) * width);
    const rowBytes = width * 4;
    const splitByte = splitX * 4;

    for (let y = 0; y < height; y++) {
      const start = y * rowBytes;
      if (splitByte > 0) dst.set(leftBuf.subarray(start, start + splitByte), start);
      if (splitByte < rowBytes)
        dst.set(rightBuf.subarray(start + splitByte, start + rowBytes), start + splitByte);
    }
    ctx.putImageData(comp, 0, 0);
  };

  // Recompute left/right tone-mapped buffers only when HDR source, operator, or exposure changes
  useEffect(() => {
    if (!hdr || !canvasRef.current) return;
    const canvas = canvasRef.current;
    if (canvas.width !== hdr.width || canvas.height !== hdr.height) {
      canvas.width = hdr.width;
      canvas.height = hdr.height;
    }
    leftBufRef.current = renderToneLayer(hdr, leftOp, gain);
    rightBufRef.current = renderToneLayer(hdr, rightOp, gain);
    drawComposite(splitPct);
  }, [hdr, leftOp, rightOp, gain]);

  // Fast composite redraw when user drags split curtain
  useEffect(() => {
    if (!hdr || !leftBufRef.current || !rightBufRef.current) return;
    const raf = requestAnimationFrame(() => drawComposite(splitPct));
    return () => cancelAnimationFrame(raf);
  }, [splitPct, hdr]);

  const setSplitFromClientX = (clientX: number) => {
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    setSplitPct(clamp(pct, 8, 92));
  };

  const onCurtainDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    setSplitFromClientX(e.clientX);
  };

  const onCurtainMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    setSplitFromClientX(e.clientX);
  };

  const onCurtainUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const onHandleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setSplitPct((v) => clamp(v - 4, 8, 92));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setSplitPct((v) => clamp(v + 4, 8, 92));
    } else if (e.key === "Home") {
      e.preventDefault();
      setSplitPct(12);
    } else if (e.key === "End") {
      e.preventDefault();
      setSplitPct(88);
    }
  };

  const curveW = 360;
  const curveH = 148;
  const evMin = -4;
  const evMax = 4;
  const leftCurvePath = useMemo(
    () => buildCurvePath(leftOp, evMin, evMax, curveW, curveH),
    [leftOp],
  );
  const rightCurvePath = useMemo(
    () => buildCurvePath(rightOp, evMin, evMax, curveW, curveH),
    [rightOp],
  );
  const evOffset = clamp(9.0 - ev100, evMin, evMax);
  const needleX = 16 + ((evOffset - evMin) / (evMax - evMin)) * (curveW - 32);

  const stage = PIPELINE_STAGES.find((s) => s.id === activeStage) ?? PIPELINE_STAGES[3];
  const rightMeta = TONE_OPERATOR_MAP[rightOp];
  const leftMeta = TONE_OPERATOR_MAP[leftOp];

  return (
    <div className="camera-lab">
      {/* Split-Curtain Bistro HDR Viewport */}
      <div className="camera-lab__top">
        <div
          ref={frameRef}
          className="hdr-curtain"
          onPointerDown={onCurtainDown}
          onPointerMove={onCurtainMove}
          onPointerUp={onCurtainUp}
          onPointerCancel={onCurtainUp}
        >
          <canvas
            ref={canvasRef}
            id="bistro-hdr-canvas"
            className="hdr-curtain__canvas"
            role="img"
            aria-label={`Bistro 夜景实时 HDR 分屏对照：左侧 ${leftMeta.name}，右侧 ${rightMeta.name}，当前曝光 EV100 ${ev100.toFixed(1)}`}
          />
          {!hdr && (
            <img
              className="hdr-curtain__fallback"
              src={asset("images/bistro-facade.webp")}
              alt="Filament 官方 Bistro 夜景渲染"
              width="1280"
              height="850"
            />
          )}

          <span className="hdr-curtain__label hdr-curtain__label--left">
            <b>{leftMeta.name}</b>
            <small>{leftMeta.cn}</small>
          </span>
          <span className="hdr-curtain__label hdr-curtain__label--right">
            <b>{rightMeta.name}</b>
            <small>{rightMeta.cn}</small>
          </span>

          <div
            id="hdr-split-handle"
            className="hdr-curtain__divider"
            style={{ left: `${splitPct}%` }}
            role="slider"
            tabIndex={0}
            aria-label="拖动分屏线对照左右色调映射算子"
            aria-valuemin={8}
            aria-valuemax={92}
            aria-valuenow={Math.round(splitPct)}
            onKeyDown={onHandleKeyDown}
          >
            <span className="hdr-curtain__knob" aria-hidden="true">
              ‹ ›
            </span>
          </div>
        </div>

        {/* Right Companion Console: Tone Mappers + Live Curve */}
        <div className="camera-panel">
          <div className="camera-panel__group">
            <div className="camera-panel__rowhead">
              <span>左侧基准参考</span>
              <span className="mono-dim">REFERENCE</span>
            </div>
            <div className="seg-row" role="group" aria-label="选择左侧对照算子">
              {LEFT_CHOICES.map((c) => (
                <button
                  key={c.id}
                  id={`hdr-left-${c.id.toLowerCase()}`}
                  type="button"
                  aria-pressed={leftOp === c.id}
                  className={leftOp === c.id ? "is-active" : ""}
                  onClick={() => setLeftOp(c.id)}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="camera-panel__group">
            <div className="camera-panel__rowhead">
              <span>右侧目标算子</span>
              <span className="mono-dim">TONE MAPPER</span>
            </div>
            <div className="seg-grid" role="group" aria-label="选择右侧色调映射算子">
              {RIGHT_CHOICES.map((id) => {
                const op = TONE_OPERATOR_MAP[id];
                return (
                  <button
                    key={id}
                    id={`hdr-right-${id.toLowerCase()}`}
                    type="button"
                    aria-pressed={rightOp === id}
                    className={rightOp === id ? "is-active" : ""}
                    onClick={() => onChange({ toneMapping: id })}
                  >
                    <span>{op.name}</span>
                  </button>
                );
              })}
            </div>
            <p className="camera-panel__note">{rightMeta.summary}</p>
          </div>

          {/* Live SVG HDR Transfer Curve */}
          <div className="curve-scope">
            <div className="camera-panel__rowhead">
              <span>HDR 传输曲线</span>
              <span className="mono-dim">-4 EV → +4 EV</span>
            </div>
            <svg
              viewBox={`0 0 ${curveW} ${curveH}`}
              className="curve-scope__svg"
              aria-hidden="true"
            >
              <line
                x1="16"
                y1="14"
                x2="344"
                y2="14"
                stroke="rgba(244,238,228,0.08)"
                strokeDasharray="3 4"
              />
              <line
                x1="16"
                y1="74"
                x2="344"
                y2="74"
                stroke="rgba(244,238,228,0.08)"
                strokeDasharray="3 4"
              />
              <line x1="16" y1="134" x2="344" y2="134" stroke="rgba(244,238,228,0.16)" />
              <line
                x1="180"
                y1="14"
                x2="180"
                y2="134"
                stroke="rgba(244,238,228,0.08)"
                strokeDasharray="2 5"
              />

              {/* Current exposure offset indicator */}
              <line
                x1={needleX}
                y1="10"
                x2={needleX}
                y2="134"
                stroke="var(--filament-color)"
                strokeOpacity="0.45"
                strokeWidth="1"
              />
              <circle cx={needleX} cy="12" r="2.5" fill="var(--filament-color)" />

              {/* Reference left operator curve */}
              <path
                d={leftCurvePath}
                fill="none"
                stroke="rgba(244,238,228,0.42)"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              {/* Active right operator curve */}
              <path
                d={rightCurvePath}
                fill="none"
                stroke="var(--filament-color)"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
            <div className="curve-scope__legend">
              <span>
                <i className="is-ref" aria-hidden="true" />
                {leftMeta.name}
              </span>
              <span>
                <i className="is-act" aria-hidden="true" />
                {rightMeta.name}
              </span>
              <span>增益 {gain.toFixed(2)}×</span>
            </div>
          </div>
        </div>
      </div>

      {/* Physical Camera Exposure Deck (synced with Hero 3D WASM stage!) */}
      <div className="exposure-deck">
        <div className="exposure-deck__readout">
          <span className="mono-tag">PHYSICAL CAMERA</span>
          <div className="exposure-deck__ev">
            EV<sub>100</sub> <strong>{ev100.toFixed(1)}</strong>
          </div>
          <code className="exposure-deck__cpp">
            camera-&gt;setExposure({light.aperture.toFixed(1)}f, 1.0f / {light.shutterDenom}.0f,{" "}
            {light.iso}.0f);
          </code>
        </div>

        <div className="exposure-deck__dials">
          <div className="dial-group">
            <div className="dial-group__head">
              <span>光圈 Aperture</span>
              <output>f/{light.aperture}</output>
            </div>
            <div className="dial-stops" role="group" aria-label="光圈值">
              {APERTURE_STOPS.map((stop) => (
                <button
                  key={stop}
                  type="button"
                  aria-pressed={light.aperture === stop}
                  className={light.aperture === stop ? "is-active" : ""}
                  onClick={() => onChange({ aperture: stop })}
                >
                  {stop}
                </button>
              ))}
            </div>
          </div>

          <div className="dial-group">
            <div className="dial-group__head">
              <span>快门 Shutter</span>
              <output>1/{light.shutterDenom}s</output>
            </div>
            <div className="dial-stops" role="group" aria-label="快门速度">
              {SHUTTER_DENOMS.map((denom) => (
                <button
                  key={denom}
                  type="button"
                  aria-pressed={light.shutterDenom === denom}
                  className={light.shutterDenom === denom ? "is-active" : ""}
                  onClick={() => onChange({ shutterDenom: denom })}
                >
                  1/{denom}
                </button>
              ))}
            </div>
          </div>

          <div className="dial-group">
            <div className="dial-group__head">
              <span>感光度 ISO</span>
              <output>{light.iso}</output>
            </div>
            <div className="dial-stops" role="group" aria-label="感光度 ISO">
              {ISO_STOPS.map((iso) => (
                <button
                  key={iso}
                  type="button"
                  aria-pressed={light.iso === iso}
                  className={light.iso === iso ? "is-active" : ""}
                  onClick={() => onChange({ iso })}
                >
                  {iso}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Clustered Forward 4-Stage Pipeline Strip */}
      <div className="pipeline-strip">
        <div
          className="pipeline-strip__tabs"
          role="tablist"
          aria-label="Clustered Forward 管线阶段"
        >
          {PIPELINE_STAGES.map((item) => (
            <button
              key={item.id}
              id={`pipeline-stage-${item.id}`}
              type="button"
              role="tab"
              aria-selected={activeStage === item.id}
              className={`pipeline-strip__tab${activeStage === item.id ? " is-active" : ""}`}
              onClick={() => setActiveStage(item.id)}
            >
              <span className="pipeline-strip__idx">{item.index}</span>
              <strong>{item.title}</strong>
              <small>{item.en}</small>
            </button>
          ))}
        </div>

        <div
          className="pipeline-strip__detail"
          role="tabpanel"
          aria-labelledby={`pipeline-stage-${stage.id}`}
        >
          <p>{stage.detail}</p>
          <dl>
            {stage.specs.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <p className="camera-lab__footnote">
        注：Bistro 底图经高光区线性 HDR 能量还原后逐像素实时色调映射；调整上方光圈、快门、ISO
        或右侧算子，会同步驱动首屏 FlightHelmet 3D 视口曝光。
      </p>
    </div>
  );
}
