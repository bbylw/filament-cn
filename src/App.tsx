import { useEffect, useRef } from "react";
import { FilamentBulb } from "./components/FilamentBulb";
import { BrdfDiagram } from "./components/BrdfDiagram";
import { FilamentViewer } from "./components/FilamentViewer";
import { PlatformGlyph } from "./components/PlatformGlyph";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { MaterialLab } from "./components/MaterialLab";
import { QuickStart } from "./components/QuickStart";
import { SectionRail } from "./components/SectionRail";
import { links } from "./lib/site";
import { useReveal } from "./lib/useReveal";
import { useScrollSpy } from "./lib/useScrollSpy";

function ScrollProgress() {
  const barRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const update = () => {
      const root = document.documentElement;
      const max = root.scrollHeight - root.clientHeight;
      const progress = max > 0 ? root.scrollTop / max : 0;
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${progress})`;
      }
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <div className="scroll-progress" aria-hidden="true">
      <span ref={barRef} />
    </div>
  );
}

function SectionHead({
  index,
  label,
  light = false,
}: {
  index: string;
  label: string;
  light?: boolean;
}) {
  return (
    <div className={`section-head${light ? " is-light" : ""}`} data-reveal>
      <span className="section-head__index">{index}</span>
      <span className="section-head__label">{label}</span>
      <span className="section-head__line" />
      <span className="section-head__meta">FILAMENT / 1.82.0</span>
    </div>
  );
}

const capabilities = [
  {
    index: "01",
    key: "LIGHT",
    title: "Clustered Forward",
    text: "聚类前向渲染把大量动态光源压进同一帧。移动端的预算，桌面端的密度。",
  },
  {
    index: "02",
    key: "MATERIAL",
    title: "Physical BRDF",
    text: "金属、电介质、清漆、布料与次表面。参数与真实世界同构，而不是靠感觉调出来。",
  },
  {
    index: "03",
    key: "SHADOW",
    title: "Cascaded & Contact",
    text: "级联阴影、接触阴影、SSAO 与 VSM 变体过滤，让阴影有层次，也有边界。",
  },
  {
    index: "04",
    key: "IMAGE",
    title: "HDR & Post",
    text: "ACES 色调映射、Bloom、SSR 与 TAA/FXAA。一条可校准、可回退的图像管线。",
  },
];

const platforms = [
  { index: "01", name: "Android", backend: "VULKAN / GLES 3.0+", api: "JAVA · JNI" },
  { index: "02", name: "iOS", backend: "METAL", api: "SWIFT · C++" },
  { index: "03", name: "Linux", backend: "VULKAN / GL 4.1+", api: "C++" },
  { index: "04", name: "macOS", backend: "METAL", api: "C++" },
  { index: "05", name: "Windows", backend: "VULKAN / GL", api: "C++" },
  { index: "06", name: "Web", backend: "WEBGL 2 / WEBGPU", api: "JAVASCRIPT" },
];

const releaseNotes = [
  {
    index: "01",
    title: "SRE 特化常量",
    text: "为特定设备与场景裁剪着色器常量，把通用路径收敛成更适合当前 GPU 的那一条。",
  },
  {
    index: "02",
    title: "VSM 变体过滤",
    text: "variantFilter: [vsm] 保留色彩通道着色器；在 VSM、DPCF、PCSS 视图下不再因缺少变体而中断。",
  },
  {
    index: "03",
    title: "SkipFrameHint",
    text: "Renderer::skipFrame() 接受跳过提示。没有内容变化的帧，不必被完整地画出来。",
  },
  {
    index: "04",
    title: "更小的材质",
    text: "Vulkan SPIR-V 的 ID 重排让材质体积约缩小 15%，把编译与内存的压力一起降下来。",
  },
];

export default function App() {
  useReveal();
  const active = useScrollSpy();

  return (
    <>
      <ScrollProgress />
      <Header active={active} />
      <SectionRail active={active} />

      <main id="main">
        <section className="hero" id="top">
          <div className="hero__bulb-wrap" aria-hidden="true">
            <FilamentBulb className="hero__bulb" />
          </div>
          <div className="hero__beam" aria-hidden="true" />

          <div className="shell hero__grid">
            <div className="hero__copy">
              <div className="hero__eyebrow" data-reveal>
                <span className="eyebrow">GOOGLE / OPEN SOURCE</span>
                <span className="hero__eyebrow-rule" />
                <span className="mono-label">LIGHT BENCH / 001</span>
              </div>

              <h1 className="hero__title" data-reveal>
                <span className="hero__line">光，</span>
                <span className="hero__line hero__line--offset">可以被</span>
                <span className="hero__line hero__line--far">
                  <em>测量</em>。
                </span>
              </h1>

              <p className="hero__latin" data-reveal>
                LIGHT, MEASURED.
              </p>

              <p className="hero__lede" data-reveal>
                Filament 把光照、材质与像素，变成一条可验证的物理管线。Google 开源的实时 PBR
                引擎，让同一束光落在手机、桌面与 Web 上。
              </p>

              <div className="hero__actions" data-reveal>
                <a className="button button--solid" href="#rendering">
                  进入光室
                </a>
                <a className="button button--ghost" href="#start">
                  开始集成
                </a>
              </div>

              <dl className="hero__meta">
                <div>
                  <dt>VERSION</dt>
                  <dd>1.82.0</dd>
                </div>
                <div>
                  <dt>LICENSE</dt>
                  <dd>APACHE-2.0</dd>
                </div>
                <div>
                  <dt>CORE</dt>
                  <dd>C++17</dd>
                </div>
              </dl>
            </div>

            <div className="hero__stage" data-reveal>
              <div className="hero__stage-head">
                <span className="mono-label">SPECIMEN / 01</span>
                <span className="hero__stage-status">
                  <span className="live-tag__dot" aria-hidden="true" />
                  FLIGHT HELMET / LIVE
                </span>
              </div>
              <FilamentViewer />
            </div>
          </div>

          <div className="shell hero__foot">
            <span className="mono-label">LIGHT / MATERIAL / PIXEL</span>
            <div className="hero__spectrum" aria-hidden="true">
              <span className="hero__spectrum-bar" />
              <span className="hero__spectrum-labels">
                <span>2000K</span>
                <i />
                <span>3200K</span>
                <i />
                <span>5600K</span>
                <i />
                <span>6500K</span>
              </span>
            </div>
            <span className="mono-label">SCROLL / 02</span>
          </div>
        </section>

        <section className="section engine" id="engine">
          <div className="shell">
            <SectionHead index="01" label="WHY FILAMENT" />

            <div className="engine__grid">
              <div className="engine__statement" data-reveal>
                <h2>
                  小，
                  <br />
                  是设计目标。
                  <br />
                  <em>物理正确，</em>
                  <br />
                  <em>是底线。</em>
                </h2>
                <p className="engine__latin">
                  SMALL BY DESIGN.
                  <br />
                  PHYSICALLY CORRECT BY DEFAULT.
                </p>

                <figure className="engine__diagram" data-reveal>
                  <BrdfDiagram />
                  <figcaption>LIGHT PATH / 一束光如何离开表面</figcaption>
                </figure>
              </div>

              <div className="engine__body">
                <p className="lede" data-reveal>
                  大多数引擎在“效果”和“体积”之间做取舍。Filament
                  把两者都当作约束：一个可以嵌进移动应用的渲染核心，仍然使用真实的 PBR、精确的 IBL
                  和可验证的色彩管线。
                </p>
                <p data-reveal>
                  它不替你决定世界长什么样。它只保证，光进入场景之后，会按照物理规律离开。
                </p>

                <div className="principles">
                  <div className="principle" data-reveal>
                    <span className="principle__key">TIGHT</span>
                    <div>
                      <h3>小，才能被嵌入</h3>
                      <p>不把编辑器、场景图或资源管线强加给你。只留下渲染所需的骨架。</p>
                    </div>
                  </div>
                  <div className="principle" data-reveal>
                    <span className="principle__key">PHYSICAL</span>
                    <div>
                      <h3>每一步都可追溯</h3>
                      <p>从 BRDF 到色调映射，参数有物理含义，结果可以被校准和复现。</p>
                    </div>
                  </div>
                  <div className="principle" data-reveal>
                    <span className="principle__key">PORTABLE</span>
                    <div>
                      <h3>同一套光，跨平台成立</h3>
                      <p>材质与光照不因后端改变。差异被收敛在引擎里，而不是散落在内容里。</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section section--ink rendering" id="rendering">
          <div className="shell">
            <SectionHead index="02" label="RENDERING" light />

            <div className="rendering__intro">
              <h2 data-reveal>
                把每一帧，
                <br />
                <em>拆成可验证的物理。</em>
              </h2>
              <p data-reveal>
                光照、材质、阴影、后处理，不是四个滤镜。它们是一条连续的图像管线，每一段都能被单独替换、验证和回退。
              </p>
            </div>

            <div className="rendering__grid">
              <figure className="rendering__figure" data-reveal>
                <div className="rendering__image-wrap">
                  <img
                    src="./images/bistro-facade.webp"
                    alt="Filament 官方 Bistro 场景实时渲染：夜间建筑立面、暖色壁灯、石材与玻璃细节"
                    width="1280"
                    height="850"
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="rendering__image-index mono-label">BISTRO / 01</span>
                </div>
                <figcaption>
                  <span>官方示例 · 实时渲染</span>
                  <span>IBL / SHADOWS / PBR</span>
                </figcaption>
              </figure>

              <ol className="capabilities">
                {capabilities.map((item) => (
                  <li key={item.index} className="capability" data-reveal>
                    <div className="capability__top">
                      <span className="mono-label">{item.index}</span>
                      <span className="mono-label">{item.key}</span>
                    </div>
                    <h3>{item.title}</h3>
                    <p>{item.text}</p>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rendering__footer" data-reveal>
              <span className="mono-label">PIPELINE</span>
              <div className="rendering__path">
                <span>Material</span>
                <i />
                <span>Lighting</span>
                <i />
                <span>Shadow</span>
                <i />
                <span>Post</span>
                <i />
                <span>Pixel</span>
              </div>
            </div>
          </div>
        </section>

        <section className="section materials" id="materials">
          <div className="shell">
            <SectionHead index="03" label="MATERIALS" />

            <div className="materials__intro">
              <h2 data-reveal>
                材质不是贴图，
                <br />
                <em>是光的回答。</em>
              </h2>
              <p data-reveal>
                一份 <code>.mat</code>{" "}
                描述表面的物理意图，编译成各后端可执行的着色器。切换平台时，材质的语义不变。
              </p>
            </div>

            <MaterialLab />

            <div className="materials__note" data-reveal>
              <span className="mono-label">MATERIAL SYSTEM / 04</span>
              <p>
                同一份材质，编译到 Metal、Vulkan、GLES 与 WebGPU。不是四套实现，而是同一种描述。
              </p>
              <a className="text-link" href={links.materials} target="_blank" rel="noreferrer">
                阅读材质文档
              </a>
            </div>
          </div>
        </section>

        <section className="section platforms" id="platforms">
          <div className="shell">
            <SectionHead index="04" label="PLATFORMS" />

            <div className="platforms__intro">
              <h2 data-reveal>
                一次编写，
                <br />
                <em>在每种光里成立。</em>
              </h2>
              <p data-reveal>
                从一部中端手机到工作站，Filament
                用同一套材质描述和渲染语义。平台差异被收敛在后端，而不是散落在内容里。
              </p>
            </div>

            <div className="platforms__grid">
              {platforms.map((platform) => (
                <article className="platform-card" key={platform.index} data-reveal>
                  <div className="platform-card__top">
                    <span className="mono-label">{platform.index}</span>
                    <span className="platform-card__dot" aria-hidden="true" />
                  </div>
                  <span className="platform-card__glyph">
                    <PlatformGlyph name={platform.name} />
                  </span>
                  <h3>{platform.name}</h3>
                  <p>{platform.backend}</p>
                  <span>{platform.api}</span>
                </article>
              ))}
            </div>

            <div className="platforms__backends" data-reveal>
              <span className="mono-label">BACKENDS</span>
              <div>
                <span>OPENGL 4.1+</span>
                <span>OPENGL ES 3.0+</span>
                <span>METAL</span>
                <span>VULKAN 1.0</span>
                <span>WEBGPU</span>
                <span>WEBGL 2</span>
              </div>
              <span className="mono-label">C++17 / JAVA / JAVASCRIPT</span>
            </div>
          </div>
        </section>

        <section className="section section--ink release" id="release">
          <div className="shell">
            <SectionHead index="05" label="RELEASE" light />

            <div className="release__grid">
              <div className="release__version" data-reveal>
                <span className="mono-label">LATEST STABLE / 2026.12.14</span>
                <div className="release__number">
                  1.82<span>.0</span>
                </div>
                <p>一次更安静的更新：更少的着色器分支，更小的材质，更准确的帧。</p>
                <a
                  className="text-link text-link--light"
                  href={links.releaseNotes}
                  target="_blank"
                  rel="noreferrer"
                >
                  阅读完整发布说明
                </a>
              </div>

              <ol className="release__list">
                {releaseNotes.map((note) => (
                  <li key={note.index} data-reveal>
                    <span className="mono-label">{note.index}</span>
                    <div>
                      <h3>{note.title}</h3>
                      <p>{note.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="release__previous" data-reveal>
              <span className="mono-label">PREVIOUS / v1.81</span>
              <p>
                iridescence · anisotropy · diffuse transmission · retroreflection · 16-bit
                normalized textures
              </p>
            </div>
          </div>
        </section>

        <section className="section start" id="start">
          <div className="shell">
            <SectionHead index="06" label="START" />

            <div className="start__grid">
              <div className="start__copy">
                <h2 data-reveal>
                  从一次
                  <br />
                  <em>引擎初始化</em>
                  <br />
                  开始。
                </h2>
                <p data-reveal>
                  不需要完整的编辑器，也不需要一条固定的资源管线。创建 Engine、Renderer、View 和
                  Scene，然后开始画。
                </p>

                <div className="start__links" data-reveal>
                  <a className="text-link" href={links.docs} target="_blank" rel="noreferrer">
                    官方文档
                  </a>
                  <a className="text-link" href={links.api} target="_blank" rel="noreferrer">
                    API Reference
                  </a>
                  <a className="text-link" href={links.samples} target="_blank" rel="noreferrer">
                    示例工程
                  </a>
                  <a className="text-link" href={links.github} target="_blank" rel="noreferrer">
                    GitHub
                  </a>
                </div>

                <p className="start__note" data-reveal>
                  官方文档以英文维护；页面内容取自 v1.82.0。
                </p>
              </div>

              <div className="start__console" data-reveal>
                <QuickStart />
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
