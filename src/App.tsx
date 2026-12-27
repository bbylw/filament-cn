import { useState, type CSSProperties } from "react";
import { ArchitectureAtlas } from "./components/ArchitectureAtlas";
import { IncandescentCoil } from "./components/FilamentEmblem";
import { FilamentSpine } from "./components/FilamentSpine";
import { FilamentStage3D } from "./components/FilamentStage3D";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { MaterialMatrixLab } from "./components/MaterialMatrixLab";
import { OpticalCameraLab } from "./components/OpticalCameraLab";
import { QuickStart } from "./components/QuickStart";
import { ReleaseChronicle } from "./components/ReleaseChronicle";
import {
  DEFAULT_OPTICAL_LIGHT,
  ILLUMINANT_ORDER,
  ILLUMINANTS,
  computeEv100,
  kelvinDescriptor,
  kelvinToHex,
  kelvinToRgbCsv,
  type IlluminantPresetId,
  type OpticalLightState,
} from "./lib/optics";
import { links } from "./lib/site";
import { useReveal } from "./lib/useReveal";
import { useScrollSpy } from "./lib/useScrollSpy";

function ActHeader({
  index,
  en,
  title,
  lead,
}: {
  index: string;
  en: string;
  title: string;
  lead: string;
}) {
  return (
    <header className="act-head" data-reveal>
      <div className="act-head__meta">
        <span className="act-head__no">{index}</span>
        <span className="act-head__line" aria-hidden="true" />
        <span className="act-head__en">{en}</span>
      </div>
      <div className="act-head__content">
        <h2>{title}</h2>
        <p>{lead}</p>
      </div>
    </header>
  );
}

const CORE_OBJECTS = [
  { name: "Engine", desc: "承载图形后端上下文、着色器与显存生命周期" },
  { name: "Renderer", desc: "调度 SwapChain 帧提交、Clear 与后处理执行" },
  { name: "View", desc: "绑定物理相机、场景以及色调映射 / Bloom 选项" },
  { name: "Scene", desc: "管理可绘制实体、物理光源与预过滤 IBL 环境光" },
];

export default function App() {
  const active = useScrollSpy();
  useReveal();

  const [light, setLight] = useState<OpticalLightState>(DEFAULT_OPTICAL_LIGHT);
  const [autoRotate, setAutoRotate] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);

  const updateLight = (patch: Partial<OpticalLightState>) =>
    setLight((cur) => ({ ...cur, ...patch }));

  const applyPreset = (preset: IlluminantPresetId) => {
    const info = ILLUMINANTS[preset];
    setLight((cur) => ({
      ...cur,
      preset,
      kelvin: info.kelvin,
    }));
  };

  const cyclePreset = () => {
    const nextIdx = (ILLUMINANT_ORDER.indexOf(light.preset) + 1) % ILLUMINANT_ORDER.length;
    applyPreset(ILLUMINANT_ORDER[nextIdx]);
  };

  const handleReset = () => {
    setLight({ ...DEFAULT_OPTICAL_LIGHT });
    setAutoRotate(true);
    setResetSignal((n) => n + 1);
  };

  const filamentColor = kelvinToHex(light.kelvin);
  const filamentRgb = kelvinToRgbCsv(light.kelvin);
  const presetInfo = ILLUMINANTS[light.preset];
  const luxNow = Math.round(presetInfo.lux * light.keyIntensity);
  const ev100 = computeEv100(light.aperture, light.shutterDenom, light.iso);
  const kelvinPct = ((light.kelvin - 1800) / (9000 - 1800)) * 100;
  const beamX = 50 + Math.sin((light.azimuth * Math.PI) / 180) * 28;

  return (
    <div
      className="filament-app"
      style={
        {
          "--filament-color": filamentColor,
          "--filament-rgb": filamentRgb,
          "--filament-glow": `rgba(${filamentRgb}, 0.24)`,
          "--filament-beam-x": `${beamX.toFixed(1)}%`,
        } as CSSProperties
      }
    >
      <div className="film-grain" aria-hidden="true" />

      <Header
        active={active}
        kelvin={light.kelvin}
        preset={light.preset}
        onCyclePreset={cyclePreset}
      />
      <FilamentSpine active={active} />

      <main id="main">
        {/* ============ ACT I: INCANDESCENT CHAMBER HERO ============ */}
        <section className="hero" id="top">
          <div className="hero__ambient" aria-hidden="true" />

          <div className="shell hero__layout">
            <div className="hero__copy">
              <p className="hero__kicker" data-reveal>
                GOOGLE OPEN SOURCE · REAL-TIME PBR ENGINE
              </p>

              <p className="hero__latin" data-reveal>
                Ex tenebris, <em>lux physica.</em>
              </p>

              <h1 className="hero__title" data-reveal>
                一根灯丝，
                <br />
                点亮物理世界。
              </h1>

              <p className="hero__lede" data-reveal>
                Filament 将真实世界的照度（lux）、黑体色温（K）、微表面反射方程与物理相机曝光，
                凝练为一个小巧而克制的实时渲染内核——从 Android、iOS 到桌面与 Web
                浏览器，同一束光始终成立。
              </p>

              <div className="hero__actions" data-reveal>
                <a className="btn-solid" href="#camera">
                  体验相机与 HDR
                </a>
                <a className="btn-line" href="#materials">
                  进入材质矩阵
                </a>
              </div>

              <dl className="hero__facts" data-reveal>
                <div>
                  <dt>VERSION</dt>
                  <dd>1.82.0</dd>
                </div>
                <div>
                  <dt>LICENSE</dt>
                  <dd>Apache-2.0</dd>
                </div>
                <div>
                  <dt>BACKENDS</dt>
                  <dd>5 大原生后端</dd>
                </div>
              </dl>
            </div>

            <div className="hero__stage" data-reveal>
              <FilamentStage3D
                light={light}
                onChange={updateLight}
                autoRotate={autoRotate}
                onToggleAutoRotate={() => setAutoRotate((v) => !v)}
                resetSignal={resetSignal}
              />
            </div>
          </div>

          {/* Full-width bottom Tungsten Dimmer Strip */}
          <div className="shell dimmer-wrap" data-reveal>
            <div className="dimmer" aria-label="钨丝灯色温与光强控制台">
              <div className="dimmer__coil">
                <IncandescentCoil
                  kelvin={light.kelvin}
                  intensity={light.keyIntensity}
                  className="dimmer__svg"
                />
                <div className="dimmer__readout">
                  <strong>{Math.round(light.kelvin)} K</strong>
                  <span>{kelvinDescriptor(light.kelvin)}</span>
                </div>
              </div>

              <div className="dimmer__center">
                <div className="dimmer__kelvin-head">
                  <span>黑体色温 BLACKBODY SPECTRUM</span>
                  <span className="mono-dim">
                    {(luxNow / 1000).toFixed(1)}k lx · EV<sub>100</sub> {ev100.toFixed(1)}
                  </span>
                </div>

                <label className="kelvin-slider">
                  <span className="sr-only">黑体色温（1800K 到 9000K）</span>
                  <input
                    id="hero-kelvin-slider"
                    type="range"
                    min="1800"
                    max="9000"
                    step="50"
                    value={light.kelvin}
                    style={{ "--kp": `${kelvinPct}%` } as CSSProperties}
                    onChange={(e) => updateLight({ kelvin: Number(e.target.value) })}
                  />
                </label>

                <div className="dimmer__presets" role="group" aria-label="标准光源预设">
                  {ILLUMINANT_ORDER.map((id) => {
                    const p = ILLUMINANTS[id];
                    const selected = light.preset === id && light.kelvin === p.kelvin;
                    return (
                      <button
                        key={id}
                        id={`illuminant-${id}`}
                        type="button"
                        aria-pressed={selected}
                        className={selected ? "is-active" : ""}
                        onClick={() => applyPreset(id)}
                      >
                        <i aria-hidden="true" style={{ background: kelvinToHex(p.kelvin) }} />
                        <span>{p.label}</span>
                        <small>{p.kelvin}K</small>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="dimmer__right">
                <label className="hair-slider">
                  <span className="hair-slider__top">
                    <span>主光光强</span>
                    <output>{Math.round(light.keyIntensity * 100)}%</output>
                  </span>
                  <input
                    id="hero-intensity-slider"
                    type="range"
                    min="0.2"
                    max="2"
                    step="0.02"
                    value={light.keyIntensity}
                    style={
                      { "--p": `${((light.keyIntensity - 0.2) / 1.8) * 100}%` } as CSSProperties
                    }
                    onChange={(e) => updateLight({ keyIntensity: Number(e.target.value) })}
                  />
                </label>

                <label className="hair-slider">
                  <span className="hair-slider__top">
                    <span>环境光 IBL</span>
                    <output>{Math.round(light.iblIntensity * 100)}%</output>
                  </span>
                  <input
                    id="hero-ibl-slider"
                    type="range"
                    min="0"
                    max="2"
                    step="0.02"
                    value={light.iblIntensity}
                    style={{ "--p": `${(light.iblIntensity / 2) * 100}%` } as CSSProperties}
                    onChange={(e) => updateLight({ iblIntensity: Number(e.target.value) })}
                  />
                </label>

                <div className="dimmer__toggles">
                  <button
                    type="button"
                    aria-pressed={autoRotate}
                    onClick={() => setAutoRotate((v) => !v)}
                  >
                    {autoRotate ? "旋转：开" : "旋转：关"}
                  </button>
                  <button type="button" onClick={handleReset}>
                    复位
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============ ACT II: CAMERA, HDR & PIPELINE ============ */}
        <section className="act" id="camera">
          <div className="shell">
            <ActHeader
              index="01"
              en="CAMERA, HDR & PIPELINE"
              title="从十万 lux，到屏幕上的一个像素。"
              lead="光圈、快门与 ISO 决定线性 HDR 能量如何落入感光器；拖动分屏帘幕实时对照 AgX、ACES、PBR Neutral 与未映射线性的高光滚降差异。"
            />
            <div data-reveal>
              <OpticalCameraLab light={light} onChange={updateLight} />
            </div>
          </div>
        </section>

        {/* ============ ACT III: MATERIAL MATRIX ============ */}
        <section className="act act--chamber" id="materials">
          <div className="shell">
            <ActHeader
              index="02"
              en="MATERIAL MATRIX · GGX"
              title="材质不是贴图，是光的回答。"
              lead="在上方标本架横扫指针，对比六种物理材质如何回应同一束光；选中任意球体后，可直接拖动球面光源并实时查看微表面 BRDF 极坐标波瓣。"
            />
            <div data-reveal>
              <MaterialMatrixLab />
            </div>
          </div>
        </section>

        {/* ============ ACT IV: ARCHITECTURE & BACKENDS ============ */}
        <section className="act" id="architecture">
          <div className="shell">
            <ActHeader
              index="03"
              en="BACKEND TOPOLOGY & TOOLCHAIN"
              title="同一套物理，跑在每一种 GPU 上。"
              lead="上层只描述一次材质与光照语义。点击平台查看 C++17 内核如何路由到 Vulkan、Metal、OpenGL、WebGPU 与 WebGL 2.0，以及配套工具链与 glTF 2.0 扩展支持。"
            />
            <div data-reveal>
              <ArchitectureAtlas />
            </div>
          </div>
        </section>

        {/* ============ ACT V: RELEASE CHRONICLE ============ */}
        <section className="act act--chamber" id="release">
          <div className="shell">
            <ActHeader
              index="04"
              en="RELEASE MONOGRAPH"
              title="克制而精密的内核演进。"
              lead="每一代发布都围绕更低的移动端开销、更紧凑的着色器体积与更忠实的光学表现。"
            />
            <div data-reveal>
              <ReleaseChronicle />
            </div>
          </div>
        </section>

        {/* ============ ACT VI: QUICKSTART ============ */}
        <section className="act" id="start">
          <div className="shell">
            <div className="start-split">
              <div className="start-split__copy">
                <div className="act-head__meta" data-reveal>
                  <span className="act-head__no">05</span>
                  <span className="act-head__line" aria-hidden="true" />
                  <span className="act-head__en">QUICKSTART</span>
                </div>
                <h2 data-reveal>先让第一帧亮起来。</h2>
                <p data-reveal>
                  Filament 的最小渲染闭环只需要四个核心对象：Engine、Renderer、View、Scene。
                  不需要迁移资产管线，也不必引入庞大的编辑器运行时。
                </p>

                <ol className="core-objects">
                  {CORE_OBJECTS.map((obj, i) => (
                    <li key={obj.name} data-reveal>
                      <span>0{i + 1}</span>
                      <div>
                        <code>{obj.name}</code>
                        <p>{obj.desc}</p>
                      </div>
                    </li>
                  ))}
                </ol>

                <div className="start-links" data-reveal>
                  <a href={links.docs} target="_blank" rel="noreferrer">
                    官方文档 ↗
                  </a>
                  <a href={links.materials} target="_blank" rel="noreferrer">
                    材质参考 ↗
                  </a>
                  <a href={links.api} target="_blank" rel="noreferrer">
                    API 手册 ↗
                  </a>
                  <a href={links.github} target="_blank" rel="noreferrer">
                    GitHub ↗
                  </a>
                </div>
              </div>

              <div className="start-split__code" data-reveal>
                <QuickStart />
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer kelvin={light.kelvin} />
    </div>
  );
}
