import { useState, type CSSProperties } from "react";
import {
  FilamentViewer,
  DEFAULT_LIGHT,
  LIGHT_PRESETS,
  type BenchLight,
  type PresetId,
} from "./components/FilamentViewer";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";
import { MaterialOpticsLab } from "./components/MaterialOpticsLab";
import { PipelineShowcase } from "./components/PipelineShowcase";
import { PlatformMatrix } from "./components/PlatformMatrix";
import { QuickStart } from "./components/QuickStart";
import { kelvinHex } from "./lib/ggxSphere";
import { links } from "./lib/site";
import { useReveal } from "./lib/useReveal";
import { useScrollSpy } from "./lib/useScrollSpy";

function ChapterHead({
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
    <header className="chapter-head" data-reveal>
      <div className="chapter-head__meta">
        <span className="chapter-head__index">{index}</span>
        <span className="chapter-head__rule" aria-hidden="true" />
        <span className="chapter-head__en">{en}</span>
      </div>
      <div className="chapter-head__body">
        <h2>{title}</h2>
        <p>{lead}</p>
      </div>
    </header>
  );
}

const releaseItems = [
  {
    tag: "SHADER",
    title: "SRE 特化常量",
    body: "针对特定设备裁剪着色器特化常量，减少通用分支在 GPU 上的执行与寄存器压力，让材质变体更贴近目标硬件。",
  },
  {
    tag: "SHADOW",
    title: "VSM 变体过滤",
    body: "通过 variantFilter: [vsm] 保留色彩通道着色器变体；切换 VSM、DPCF、PCSS 阴影视图时不再因缺少变体而中断渲染。",
  },
  {
    tag: "RUNTIME",
    title: "SkipFrameHint",
    body: "Renderer::skipFrame() 支持传入跳过提示。场景没有变化的帧可以直接省掉完整绘制开销，把电量还给移动设备。",
  },
  {
    tag: "SIZE",
    title: "SPIR-V 体积缩减约 15%",
    body: "重新排列 Vulkan SPIR-V 指令 ID，压缩生成的着色器字节流，同时降低编译耗时与显存驻留压力。",
  },
];

const coreObjects = [
  { name: "Engine", desc: "创建渲染后端上下文，管理驱动与内存资源" },
  { name: "Renderer", desc: "调度帧提交、Clear 与后处理执行时机" },
  { name: "View", desc: "绑定相机、场景与色调映射 / Bloom 选项" },
  { name: "Scene", desc: "承载可绘制实体、光源与环境光 IBL" },
];

export default function App() {
  const active = useScrollSpy();
  useReveal();
  const [light, setLight] = useState<BenchLight>(DEFAULT_LIGHT);

  const updateLight = (patch: Partial<BenchLight>) => setLight((cur) => ({ ...cur, ...patch }));

  const applyPreset = (preset: PresetId) => {
    const info = LIGHT_PRESETS[preset];
    setLight((cur) => ({
      ...cur,
      preset,
      kelvin: info.kelvin,
      key: 1,
      ibl: 1,
      azimuth: 0,
    }));
  };

  const thermal = kelvinHex(light.kelvin);
  const kelvinPct = ((light.kelvin - 2000) / 8000) * 100;

  return (
    <div
      className="spectral-app"
      style={
        {
          "--thermal": thermal,
        } as CSSProperties
      }
    >
      <Header active={active} kelvin={light.kelvin} />

      <main id="main">
        {/* ============ HERO: SPECTRAL BENCH ============ */}
        <section className="hero" id="top">
          <div className="hero__bg" aria-hidden="true">
            <div className="hero__aurora" />
            <div className="hero__grid" />
          </div>

          <div className="shell hero__grid-inner">
            <div className="hero__copy">
              <div className="hero__eyebrow" data-reveal>
                <span className="hero__pulse" aria-hidden="true" />
                <span>GOOGLE / REAL-TIME PBR ENGINE</span>
              </div>

              <p className="hero__latin" data-reveal>
                Lumen, materia, <em>veritas.</em>
              </p>

              <h1 className="hero__title" data-reveal>
                让光，
                <br />
                <span className="hero__title-grad">服从物理</span>。
              </h1>

              <p className="hero__lede" data-reveal>
                Filament 是 Google 开源的实时物理渲染引擎。从 lux 照度、黑体色温到 GGX
                微表面反射与电影级色调映射——每一束光都有可推导的去向，在手机、桌面与浏览器里同样成立。
              </p>

              <div className="hero__actions" data-reveal>
                <a className="btn btn--thermal" href="#materials">
                  探索材质光学
                </a>
                <a className="btn btn--ghost" href="#start">
                  快速开始
                </a>
              </div>

              <dl className="hero__stats" data-reveal>
                <div>
                  <dt>LATEST</dt>
                  <dd>1.82.0</dd>
                </div>
                <div>
                  <dt>LICENSE</dt>
                  <dd>Apache-2.0</dd>
                </div>
                <div>
                  <dt>PLATFORMS</dt>
                  <dd>6 端原生</dd>
                </div>
              </dl>
            </div>

            <div className="hero__bench" data-reveal>
              <FilamentViewer light={light} onChange={updateLight} onPreset={applyPreset} />
            </div>
          </div>

          <div className="shell hero__kelvinbar" aria-label={`当前主光色温 ${light.kelvin} 开尔文`}>
            <span className="hero__kelvinbar-tag">BLACKBODY SPECTRUM</span>
            <div className="kelvin-track" aria-hidden="true">
              <span className="kelvin-track__marker" style={{ left: `${kelvinPct}%` }} />
            </div>
            <div className="kelvin-labels" aria-hidden="true">
              <span>2000K</span>
              <span>3200K 钨丝</span>
              <span>4300K</span>
              <span>6500K D65</span>
              <span>10000K 天光</span>
            </div>
          </div>
        </section>

        {/* ============ 01 IMAGE PIPELINE ============ */}
        <section className="chapter chapter--pipeline" id="pipeline">
          <div className="shell">
            <ChapterHead
              index="01"
              en="IMAGE PIPELINE"
              title="从一束光，到屏幕上的一个像素。"
              lead="照明、材质、阴影与后处理不是彼此独立的滤镜，而是一条连续的物理管线。切换下方四个阶段，观察 Bistro 夜景中每一环各自改变了什么。"
            />
            <div data-reveal>
              <PipelineShowcase />
            </div>

            <div className="pillars">
              <article className="pillar" data-reveal>
                <span className="pillar__no">A</span>
                <h3>小而可嵌入</h3>
                <p>
                  不强行塞给你编辑器、场景图或资产商店。只留下渲染核心，嵌进 App、车机或网页里。
                </p>
              </article>
              <article className="pillar" data-reveal>
                <span className="pillar__no">B</span>
                <h3>物理相机模型</h3>
                <p>
                  用光圈 f-stop、快门速度与 ISO 感光度表达曝光。一盏灯有多亮，用流明和勒克斯说话。
                </p>
              </article>
              <article className="pillar" data-reveal>
                <span className="pillar__no">C</span>
                <h3>结果可校准</h3>
                <p>
                  光照能量守恒、材质参数有据可查，输出色域与色调映射明确——同一帧在每台设备上都对得上。
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* ============ 02 MATERIAL OPTICS ============ */}
        <section className="chapter chapter--materials" id="materials">
          <div className="shell">
            <ChapterHead
              index="02"
              en="MATERIAL OPTICS · GGX"
              title="材质不是贴图，是光的回答。"
              lead="下面的材质球不依赖任何 WebGL 贴图，而是由 Cook-Torrance GGX 微表面方程逐像素求解光照与柔光箱反射。切换模型、拖动参数，直接观察金属、清漆、绒布与虹彩薄膜的物理差异。"
            />
            <div data-reveal>
              <MaterialOpticsLab />
            </div>
          </div>
        </section>

        {/* ============ 03 PLATFORMS ============ */}
        <section className="chapter chapter--platforms" id="platforms">
          <div className="shell">
            <ChapterHead
              index="03"
              en="BACKEND TOPOLOGY"
              title="同一套物理，跑在每一种 GPU 上。"
              lead="材质与光照语义只属于上层一次。点击下方平台节点或左侧列表，查看 Filament 内核如何路由到 Metal、Vulkan 或 Web 后端。"
            />
            <div data-reveal>
              <PlatformMatrix />
            </div>
          </div>
        </section>

        {/* ============ 04 RELEASE ============ */}
        <section className="chapter chapter--release" id="release">
          <div className="shell">
            <div className="release__grid">
              <div className="release__hero" data-reveal>
                <span className="chapter-head__en">04 / RELEASE NOTES</span>
                <div className="release__ver">
                  1.82<span>.0</span>
                </div>
                <p className="release__date">LATEST STABLE · 2026.12.14</p>
                <p className="release__lede">
                  一次更安静、更紧凑的更新：更少的着色器分支，更小的材质字节流，以及更克制的空帧调度。
                </p>
                <a
                  className="btn btn--ghost btn--sm"
                  href={links.releaseNotes}
                  target="_blank"
                  rel="noreferrer"
                >
                  阅读完整 Release Notes
                </a>
              </div>

              <div className="release__list">
                {releaseItems.map((item, i) => (
                  <article className="release-item" key={item.tag} data-reveal>
                    <span className="release-item__tag">{item.tag}</span>
                    <div>
                      <h3>{item.title}</h3>
                      <p>{item.body}</p>
                    </div>
                    <span className="release-item__idx">0{i + 1}</span>
                  </article>
                ))}

                <div className="size-bench" data-reveal>
                  <div className="size-bench__row">
                    <span>通用 SPIR-V 材质体积</span>
                    <div className="size-bench__track">
                      <i style={{ width: "100%" }} />
                    </div>
                    <b>100%</b>
                  </div>
                  <div className="size-bench__row size-bench__row--opt">
                    <span>v1.82 ID 重排后</span>
                    <div className="size-bench__track">
                      <i style={{ width: "85%" }} />
                    </div>
                    <b>≈ 85%</b>
                  </div>
                </div>
              </div>
            </div>

            <div className="release__prev" data-reveal>
              <span className="mono-tag">PREVIOUS · v1.81</span>
              <div className="release__prev-tags">
                {[
                  "iridescence 虹彩",
                  "anisotropy 各向异性",
                  "diffuse transmission 漫透射",
                  "retroreflection 逆反射",
                  "16-bit 归一化纹理",
                ].map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
              <p>上面虹彩、拉丝与次表面预设，正来自这一代材质系统的扩展能力。</p>
            </div>
          </div>
        </section>

        {/* ============ 05 QUICKSTART ============ */}
        <section className="chapter chapter--start" id="start">
          <div className="shell">
            <div className="start__grid">
              <div className="start__copy">
                <span className="chapter-head__en" data-reveal>
                  05 / QUICKSTART
                </span>
                <h2 data-reveal>先让第一帧亮起来。</h2>
                <p data-reveal>
                  Filament
                  的最小闭环只需要四个对象：Engine、Renderer、View、Scene。不需要完整引擎编辑器，也不需要迁移你现有的资源管线。
                </p>

                <ol className="core-list">
                  {coreObjects.map((item, i) => (
                    <li key={item.name} data-reveal>
                      <span>0{i + 1}</span>
                      <div>
                        <code>{item.name}</code>
                        <p>{item.desc}</p>
                      </div>
                    </li>
                  ))}
                </ol>

                <div className="start__links" data-reveal>
                  <a href={links.docs} target="_blank" rel="noreferrer">
                    官方文档
                  </a>
                  <a href={links.api} target="_blank" rel="noreferrer">
                    API 手册
                  </a>
                  <a href={links.samples} target="_blank" rel="noreferrer">
                    官方示例
                  </a>
                  <a href={links.github} target="_blank" rel="noreferrer">
                    GitHub
                  </a>
                </div>
              </div>

              <div className="start__code" data-reveal>
                <QuickStart />
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
