import { useState, type CSSProperties, type KeyboardEvent } from "react";
import { asset } from "../lib/site";

type StageId = "material" | "cluster" | "shadow" | "post";

type Stage = {
  id: StageId;
  index: string;
  name: string;
  en: string;
  title: string;
  body: string;
  metrics: Array<[string, string]>;
  badge: string;
};

const STAGES: Stage[] = [
  {
    id: "material",
    index: "01",
    name: "材质求解",
    en: "MATERIAL & BRDF",
    title: "微表面在像素里起步",
    body: "片元着色器先求出 N·L、N·V 与微表面法线分布，把金属度、粗糙度与 F0 反射率翻译为能量守恒的 BRDF 权重。材质输入的是物理参数，不是美术凭感觉的滤镜。",
    metrics: [
      ["SHADING", "lit / cloth / subsurface"],
      ["EQUATION", "GGX + Smith + Schlick"],
      ["F0 基准", "电介质 0.04 · 金属由 albedo 决定"],
    ],
    badge: "MATERIAL INPUTS",
  },
  {
    id: "cluster",
    index: "02",
    name: "聚类光照",
    en: "CLUSTERED FORWARD",
    title: "把数百盏灯压进一张网格",
    body: "屏幕被划分为三维簇（frustum clusters），每个簇预先算出影响它的光源列表。像素只遍历真正照到它的那几盏灯——壁灯、路灯与车灯因此能在移动端同屏共存。",
    metrics: [
      ["架构", "Clustered Forward"],
      ["每簇光源", "结构体 uniform 索引列表"],
      ["单位", "物理照度 lux / 坎德拉"],
    ],
    badge: "CLUSTERED LIGHTS",
  },
  {
    id: "shadow",
    index: "03",
    name: "阴影与环境",
    en: "SHADOWS & IBL",
    title: "遮挡与漫射天光同构",
    body: "方向光使用级联阴影或 VSM 方差阴影，局部点光源配合 SSAO 补足接触暗部；环境光则由预过滤立方体贴图（Prefiltered IBL）按粗糙度查找不同 mip 层——粗糙金属反射模糊天光，镜面反射清晰建筑。",
    metrics: [
      ["阴影变体", "PCF / PCSS / VSM"],
      ["间接漫射", "球谐 SH Irradiance"],
      ["环境高光", "Prefiltered Cubemap (KTX)"],
    ],
    badge: "IBL + VSM",
  },
  {
    id: "post",
    index: "04",
    name: "色调映射",
    en: "HDR TONE MAPPING",
    title: "把十万个 lux 收进屏幕亮度",
    body: "物理光照的范围远超显示器动态范围。线性 HDR 缓冲经过曝光（EV100 / 光圈快门 ISO）、Bloom、抗锯齿，最后由色调映射算子（ACES、AgX、PBR Neutral）压缩到 sRGB 显示空间，高光不过曝成死白。",
    metrics: [
      ["色调映射", "ACES / AgX / PBR Neutral / Filmic"],
      ["曝光模型", "f-stop · 快门 · ISO · EV100"],
      ["输出色彩空间", "Rec.709 / Display P3"],
    ],
    badge: "HDR → DISPLAY",
  },
];

const ORDER: StageId[] = ["material", "cluster", "shadow", "post"];

export function PipelineShowcase() {
  const [activeId, setActiveId] = useState<StageId>("cluster");
  const stage = STAGES.find((s) => s.id === activeId) ?? STAGES[0];
  const activeIndex = ORDER.indexOf(activeId);

  const select = (id: StageId) => setActiveId(id);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const i = ORDER.indexOf(activeId);
    let next = i;
    if (event.key === "ArrowRight") next = (i + 1) % ORDER.length;
    if (event.key === "ArrowLeft") next = (i - 1 + ORDER.length) % ORDER.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = ORDER.length - 1;
    setActiveId(ORDER[next]);
    document.getElementById(`pipe-tab-${ORDER[next]}`)?.focus();
  };

  return (
    <div className="pipeline-showcase">
      <div className="pipeline-tabs" role="tablist" aria-label="成像管线阶段">
        {STAGES.map((item) => (
          <button
            key={item.id}
            id={`pipe-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={activeId === item.id}
            aria-controls="pipe-stage-panel"
            tabIndex={activeId === item.id ? 0 : -1}
            className={`pipeline-tab${activeId === item.id ? " is-active" : ""}`}
            onClick={() => select(item.id)}
            onKeyDown={onKeyDown}
          >
            <span className="pipeline-tab__idx">{item.index}</span>
            <span className="pipeline-tab__name">{item.name}</span>
            <span className="pipeline-tab__en">{item.en}</span>
          </button>
        ))}
      </div>

      <div
        id="pipe-stage-panel"
        className="pipeline-body"
        role="tabpanel"
        aria-labelledby={`pipe-tab-${activeId}`}
      >
        <figure className={`pipe-visual pipe-visual--${activeId}`}>
          <div className="pipe-visual__frame">
            <img
              src={asset("images/bistro-facade.webp")}
              alt="Filament 官方 Bistro 建筑立面实时渲染：石墙、铸铁窗棂与暖色壁灯"
              width="1280"
              height="850"
              loading="lazy"
              decoding="async"
            />
            <div className="pipe-visual__wash" aria-hidden="true" />
            <svg
              className={`pipe-visual__callout pipe-visual__callout--${activeId}`}
              viewBox="0 0 1280 850"
              aria-hidden="true"
              preserveAspectRatio="none"
            >
              {activeId === "material" && (
                <>
                  <rect x="80" y="340" width="290" height="290" rx="6" />
                  <text x="94" y="330">
                    ALBEDO · ROUGHNESS 0.62 · STONE
                  </text>
                </>
              )}
              {activeId === "cluster" && (
                <>
                  <circle cx="132" cy="212" r="66" />
                  <circle cx="894" cy="590" r="74" />
                  <path d="M132 212L360 120M894 590l180-140" strokeDasharray="4 6" />
                  <text x="208" y="196">
                    POINT LIGHT · LUX
                  </text>
                </>
              )}
              {activeId === "shadow" && (
                <>
                  <rect x="470" y="400" width="120" height="360" rx="4" />
                  <path d="M470 400L360 520V760H470" fillOpacity="0.22" />
                  <text x="480" y="388">
                    CASCADED SHADOW + AO
                  </text>
                </>
              )}
              {activeId === "post" && (
                <>
                  <path d="M40 780C300 760 420 470 700 380S1100 250 1240 220" strokeOpacity="0.8" />
                  <text x="980" y="190">
                    HDR ROLL-OFF
                  </text>
                </>
              )}
            </svg>
            <div className="pipe-visual__hud">
              <span>{stage.badge}</span>
              <span>BISTRO / OFFICIAL SCENE</span>
            </div>
          </div>
          <figcaption>官方 Bistro 实时渲染示例 · 点击上方阶段查看各环节的物理职责</figcaption>
        </figure>

        <div className="pipe-detail">
          <div className="pipe-detail__schematic" aria-hidden="true">
            <svg viewBox="0 0 420 64">
              <defs>
                <linearGradient id="pipe-grad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0" stopColor="#ffb35c" />
                  <stop offset="1" stopColor="#6cc8ff" />
                </linearGradient>
              </defs>
              <line
                x1="28"
                y1="30"
                x2="392"
                y2="30"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="2"
              />
              <line
                x1="28"
                y1="30"
                x2={28 + (activeIndex / 3) * 364}
                y2="30"
                stroke="url(#pipe-grad)"
                strokeWidth="2.5"
              />
              {ORDER.map((id, i) => {
                const cx = 28 + (i / 3) * 364;
                const on = i <= activeIndex;
                return (
                  <g key={id}>
                    <rect
                      x={cx - 12}
                      y={18}
                      width={24}
                      height={24}
                      rx={4}
                      fill={i === activeIndex ? "#ffb35c" : on ? "#3a2b1c" : "#12151c"}
                      stroke={on ? "#ffb35c" : "rgba(255,255,255,0.22)"}
                      transform={`rotate(45 ${cx} 30)`}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          <span className="pipe-detail__kicker">
            STAGE {stage.index} / {stage.en}
          </span>
          <h3>{stage.title}</h3>
          <p className="pipe-detail__body">{stage.body}</p>

          <dl className="pipe-detail__metrics">
            {stage.metrics.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="pipeline-footnote" style={{ "--stage-step": activeIndex } as CSSProperties}>
        <div>
          <strong>Clustered Forward 不是延迟渲染的翻版。</strong>
          <span>
            它保留前向渲染对 MSAA、透明物体与材质多样性的天然友好，又通过三维空间分簇把光源复杂度从
            O(像素 × 光源) 压到 O(局部可见光源)。
          </span>
        </div>
      </div>
    </div>
  );
}
