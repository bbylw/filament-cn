import { links } from "../lib/site";

const RELEASE_ITEMS = [
  {
    tag: "SHADER",
    title: "SRE 设备特化常量",
    body: "按目标 GPU 硬件能力裁剪着色器特化常量，降低通用分支执行与寄存器驻留开销。",
  },
  {
    tag: "SHADOW",
    title: "VSM 变体过滤",
    body: "通过 variantFilter: [vsm] 保留色彩通道着色器变体，切换 VSM / DPCF / PCSS 阴影时更加稳定。",
  },
  {
    tag: "RUNTIME",
    title: "SkipFrameHint 跳过提示",
    body: "Renderer::skipFrame() 允许对静止帧直接跳过完整绘制提交，把功耗预算留给移动设备。",
  },
  {
    tag: "BINARY",
    title: "SPIR-V 指令 ID 重排",
    body: "重新组织 Vulkan SPIR-V 指令编号，使材质字节流平均缩减约 15%，并减轻编译耗时。",
  },
];

const AXIOMS = [
  {
    no: "I",
    title: "小而可嵌入",
    body: "不强绑编辑器、场景图或资产商店。只交付克制的渲染内核，自由嵌入 App、车机与 Web。",
  },
  {
    no: "II",
    title: "物理单位优先",
    body: "灯光用流明与勒克斯说话，相机用 f-stop、快门速度与 ISO 描述曝光，而非无量纲魔数。",
  },
  {
    no: "III",
    title: "跨端结果可校准",
    body: "能量守恒的微表面 BRDF 与明确的色彩管理，确保同一帧在 Metal、Vulkan 与 Web 间保持一致。",
  },
];

const V181_MILESTONES = [
  "iridescence 薄膜虹彩",
  "anisotropy 各向异性",
  "diffuse transmission 漫透射",
  "retroreflection 逆反射",
  "16-bit 归一化纹理",
];

export function ReleaseChronicle() {
  return (
    <div className="release-monograph">
      <div className="release-monograph__main">
        <div className="release-monograph__lead">
          <span className="mono-tag">LATEST STABLE · 2026.12.14</span>
          <div className="release-monograph__ver">
            1.82<span>.0</span>
          </div>
          <p>
            一次克制而扎实的内核打磨：更少的着色器分支，更紧凑的材质包体，以及对移动设备更友好的空帧调度。
          </p>
          <a className="btn-line" href={links.releaseNotes} target="_blank" rel="noreferrer">
            阅读完整 Release Notes ↗
          </a>

          <div className="spirv-bar">
            <div className="spirv-bar__row">
              <span>基准 SPIR-V 材质体积</span>
              <div className="spirv-bar__track">
                <i style={{ width: "100%" }} />
              </div>
              <b>100%</b>
            </div>
            <div className="spirv-bar__row is-opt">
              <span>v1.82 ID 重排后</span>
              <div className="spirv-bar__track">
                <i style={{ width: "85%" }} />
              </div>
              <b>≈ 85%</b>
            </div>
          </div>
        </div>

        <ol className="release-log">
          {RELEASE_ITEMS.map((item, i) => (
            <li key={item.tag} className="release-log__item">
              <span className="release-log__idx">0{i + 1}</span>
              <div>
                <span className="release-log__tag">{item.tag}</span>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="release-prev">
        <span className="mono-dim">PREVIOUS · v1.81 材质里程碑</span>
        <div className="release-prev__list">
          {V181_MILESTONES.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </div>
      </div>

      <div className="axioms">
        {AXIOMS.map((ax) => (
          <article className="axiom" key={ax.no}>
            <span className="axiom__no">{ax.no}</span>
            <h3>{ax.title}</h3>
            <p>{ax.body}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
