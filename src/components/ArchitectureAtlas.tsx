import { useState } from "react";
import { links } from "../lib/site";

type PlatformId = "android" | "ios" | "macos" | "linux" | "windows" | "web";
type BackendId = "vulkan" | "metal" | "opengl" | "webgpu" | "webgl2";
type ExtCategory = "all" | "optics" | "geometry" | "scene";

const BACKENDS: Array<{ id: BackendId; name: string; detail: string }> = [
  { id: "vulkan", name: "Vulkan 1.0", detail: "显式命令缓冲与跨平台管线" },
  { id: "metal", name: "Metal", detail: "Apple GPU 原生底层路径" },
  { id: "opengl", name: "OpenGL / ES 3", detail: "ES 3.0+ · Desktop GL 4.1+" },
  { id: "webgpu", name: "WebGPU", detail: "下一代跨端计算与图形 API" },
  { id: "webgl2", name: "WebGL 2.0", detail: "主流浏览器免插件即跑" },
];

const PLATFORMS: Array<{
  id: PlatformId;
  name: string;
  cn: string;
  backends: BackendId[];
  primary: BackendId;
  backendLabel: string;
  api: string;
  pkg: string;
  install: string;
  note: string;
}> = [
  {
    id: "android",
    name: "Android",
    cn: "安卓原生",
    backends: ["vulkan", "opengl", "webgpu"],
    primary: "vulkan",
    backendLabel: "Vulkan 1.0 · OpenGL ES 3.0+ · WebGPU",
    api: "Kotlin / Java · JNI · C++17",
    pkg: "Maven Central",
    install: 'implementation("com.google.android.filament:filament-android:1.82.0")',
    note: "提供核心渲染包、gltfio、filament-utils 与运行时材质编译器 filamat-android，兼顾移动 AR 与车载座舱。",
  },
  {
    id: "ios",
    name: "iOS",
    cn: "苹果移动",
    backends: ["metal", "opengl"],
    primary: "metal",
    backendLabel: "Metal · OpenGL ES 3.0+",
    api: "Swift / Objective-C++ · C++17",
    pkg: "CocoaPods",
    install: "pod 'Filament', '~> 1.82.0'",
    note: "与 macOS 共享同一套 Metal 后端实现，支持高动态范围显示与 Xcode GPU Frame Capture 调试。",
  },
  {
    id: "macos",
    name: "macOS",
    cn: "苹果桌面",
    backends: ["metal", "vulkan", "opengl", "webgpu"],
    primary: "metal",
    backendLabel: "Metal · Vulkan · OpenGL 4.1+ · WebGPU",
    api: "C++17 · Cocoa / Metal SwapChain",
    pkg: "CMake / Release",
    install: "cmake -B build -G Ninja -DCMAKE_BUILD_TYPE=Release && cmake --build build",
    note: "同时面向 Apple Silicon 原生 Metal 渲染与跨平台 Vulkan / WebGPU 验证工具链。",
  },
  {
    id: "linux",
    name: "Linux",
    cn: "桌面与工作站",
    backends: ["vulkan", "opengl", "webgpu"],
    primary: "vulkan",
    backendLabel: "Vulkan 1.0 · OpenGL 4.1+ · WebGPU",
    api: "C++17 · X11 / Wayland / Headless",
    pkg: "CMake",
    install: "./build/samples/gltf_viewer path/to/model.gltf",
    note: "内置 gltf_viewer 与 material_sandbox 调试工具，也可用于服务端离屏物理渲染校验。",
  },
  {
    id: "windows",
    name: "Windows",
    cn: "Windows 桌面",
    backends: ["vulkan", "opengl", "webgpu"],
    primary: "vulkan",
    backendLabel: "Vulkan 1.0 · OpenGL 4.1+ · WebGPU",
    api: "C++17 · Win32 SwapChain",
    pkg: "CMake / MSVC",
    install: 'cmake -S . -B build -G "Visual Studio 17 2022" -A x64',
    note: "支持 MSVC 原生编译与 Vulkan / OpenGL / WebGPU 后端切换，上层材质与光照语义保持完全一致。",
  },
  {
    id: "web",
    name: "Web",
    cn: "浏览器 WASM",
    backends: ["webgl2", "webgpu"],
    primary: "webgl2",
    backendLabel: "WebGL 2.0 · WebGPU",
    api: "JavaScript · Emscripten WASM",
    pkg: "Official Web Build",
    install: "filament.js + filament.wasm (v1.82.0)",
    note: "将 C++17 渲染内核编译为约 4.3 MB 的 WebAssembly 模块，如你此刻在本页首屏所见。",
  },
];

const TOOLCHAIN: Array<{ name: string; role: string; desc: string }> = [
  {
    name: "matc",
    role: "离线材质编译器",
    desc: "将 .mat 材质描述编译为目标平台字节码（SPIR-V、Metal、GLSL、WGSL），提前裁剪无用变体。",
  },
  {
    name: "cmgen",
    role: "IBL 环境烘焙工具",
    desc: "把 HDR 等距柱状贴图预过滤为分层 KTX 立方体贴图与球谐（SH）漫射系数。",
  },
  {
    name: "gltfio",
    role: "glTF 2.0 资产加载器",
    desc: "完整解析骨骼蒙皮、变形目标、Draco / Meshopt 压缩与二十余项官方 PBR 材质扩展。",
  },
  {
    name: "filamat",
    role: "运行时材质构建器",
    desc: "面向编辑器与沙盒场景的嵌入式材质编译库，在应用内动态生成与校验着色器。",
  },
];

const GLTF_EXTENSIONS: Array<{ name: string; cat: Exclude<ExtCategory, "all"> }> = [
  { name: "KHR_materials_anisotropy", cat: "optics" },
  { name: "KHR_materials_clearcoat", cat: "optics" },
  { name: "KHR_materials_diffuse_transmission", cat: "optics" },
  { name: "KHR_materials_dispersion", cat: "optics" },
  { name: "KHR_materials_emissive_strength", cat: "optics" },
  { name: "KHR_materials_ior", cat: "optics" },
  { name: "KHR_materials_iridescence", cat: "optics" },
  { name: "KHR_materials_pbrSpecularGlossiness", cat: "optics" },
  { name: "KHR_materials_retroreflection", cat: "optics" },
  { name: "KHR_materials_sheen", cat: "optics" },
  { name: "KHR_materials_specular", cat: "optics" },
  { name: "KHR_materials_transmission", cat: "optics" },
  { name: "KHR_materials_unlit", cat: "optics" },
  { name: "KHR_materials_volume", cat: "optics" },
  { name: "KHR_draco_mesh_compression", cat: "geometry" },
  { name: "KHR_mesh_quantization", cat: "geometry" },
  { name: "KHR_texture_basisu", cat: "geometry" },
  { name: "KHR_texture_transform", cat: "geometry" },
  { name: "EXT_meshopt_compression", cat: "geometry" },
  { name: "KHR_lights_punctual", cat: "scene" },
  { name: "KHR_materials_variants", cat: "scene" },
];

const BACKEND_Y: Record<BackendId, number> = {
  vulkan: 60,
  metal: 138,
  opengl: 216,
  webgpu: 294,
  webgl2: 372,
};

const PLATFORM_Y: Record<PlatformId, number> = {
  android: 48,
  ios: 115,
  macos: 182,
  linux: 249,
  windows: 316,
  web: 383,
};

export function ArchitectureAtlas() {
  const [activeId, setActiveId] = useState<PlatformId>("web");
  const [copied, setCopied] = useState(false);
  const [extFilter, setExtFilter] = useState<ExtCategory>("all");

  const active = PLATFORMS.find((p) => p.id === activeId) ?? PLATFORMS[0];
  const filteredExts =
    extFilter === "all" ? GLTF_EXTENSIONS : GLTF_EXTENSIONS.filter((e) => e.cat === extFilter);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(active.install);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="arch-atlas">
      {/* Platform selector */}
      <div className="platform-row" role="group" aria-label="选择目标平台">
        {PLATFORMS.map((p, i) => (
          <button
            key={p.id}
            id={`platform-btn-${p.id}`}
            type="button"
            aria-pressed={activeId === p.id}
            className={`platform-chip${activeId === p.id ? " is-active" : ""}`}
            onClick={() => setActiveId(p.id)}
          >
            <span className="platform-chip__no">0{i + 1}</span>
            <strong>{p.name}</strong>
            <small>{p.cn}</small>
          </button>
        ))}
      </div>

      {/* Interactive Patchbay + Detail */}
      <div className="patchbay">
        <div className="patchbay__diagram">
          <div className="patchbay__legend">
            <span>C++17 内核</span>
            <span>5 大图形后端</span>
            <span>6 端平台</span>
          </div>
          <svg
            viewBox="0 0 760 432"
            role="img"
            aria-label={`跨端路由图：${active.name} 使用 ${active.backendLabel}`}
          >
            {/* Core block */}
            <rect x="20" y="128" width="144" height="176" rx="10" className="bus-core" />
            <text x="92" y="196" textAnchor="middle" className="bus-core-title">
              FILAMENT
            </text>
            <text x="92" y="218" textAnchor="middle" className="bus-core-sub">
              C++17 CORE
            </text>
            <text x="92" y="250" textAnchor="middle" className="bus-core-meta">
              BRDF · IBL · HDR
            </text>
            <text x="92" y="270" textAnchor="middle" className="bus-core-meta">
              v1.82.0
            </text>

            {/* Spine */}
            <path
              d="M164 216 H220 V60 V372"
              fill="none"
              stroke="rgba(244,238,228,0.12)"
              strokeWidth="1.5"
            />
            <path d="M164 216 H220" fill="none" stroke="var(--filament-color)" strokeWidth="2.4" />

            {/* Backends */}
            {BACKENDS.map((b) => {
              const y = BACKEND_Y[b.id];
              const lit = active.backends.includes(b.id);
              const isPrimary = active.primary === b.id;
              return (
                <g key={b.id}>
                  <path
                    d={`M220 ${y} H264`}
                    fill="none"
                    stroke={lit ? "var(--filament-color)" : "rgba(244,238,228,0.1)"}
                    strokeOpacity={lit ? (isPrimary ? 1 : 0.48) : 1}
                    strokeWidth={isPrimary ? 2.4 : lit ? 1.6 : 1.2}
                  />
                  <rect
                    x="264"
                    y={y - 28}
                    width="196"
                    height="56"
                    rx="7"
                    className={`bus-node${lit ? " is-lit" : ""}${isPrimary ? " is-primary" : ""}`}
                  />
                  <text x="280" y={y - 3} className={`bus-node-title${lit ? " is-lit" : ""}`}>
                    {b.name}
                  </text>
                  <text x="280" y={y + 15} className="bus-node-sub">
                    {b.detail}
                  </text>
                </g>
              );
            })}

            {/* Active routing curves */}
            {BACKENDS.map((b) => {
              if (!active.backends.includes(b.id)) return null;
              const by = BACKEND_Y[b.id];
              const ty = PLATFORM_Y[active.id];
              const isPrimary = b.id === active.primary;
              return (
                <path
                  key={`${active.id}-${b.id}`}
                  d={`M460 ${by} C536 ${by} 528 ${ty} 604 ${ty}`}
                  fill="none"
                  stroke="var(--filament-color)"
                  strokeOpacity={isPrimary ? 0.95 : 0.42}
                  strokeWidth={isPrimary ? 2.6 : 1.5}
                  strokeDasharray={isPrimary ? "none" : "4 5"}
                  className={isPrimary ? "bus-wire-live" : ""}
                />
              );
            })}

            {/* Platforms */}
            {PLATFORMS.map((p) => {
              const y = PLATFORM_Y[p.id];
              const selected = p.id === active.id;
              return (
                <g
                  key={p.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`选择平台 ${p.name}`}
                  className="bus-target"
                  onClick={() => setActiveId(p.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setActiveId(p.id);
                    }
                  }}
                >
                  <rect
                    x="604"
                    y={y - 22}
                    width="136"
                    height="44"
                    rx="7"
                    className={`bus-target-box${selected ? " is-active" : ""}`}
                  />
                  <circle
                    cx="624"
                    cy={y}
                    r="3.5"
                    fill={selected ? "var(--filament-color)" : "rgba(244,238,228,0.22)"}
                  />
                  <text
                    x="638"
                    y={y + 5}
                    className={`bus-target-text${selected ? " is-active" : ""}`}
                  >
                    {p.name}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="patchbay__info">
          <div className="patchbay__mobile-route" aria-hidden="true">
            <span>C++17 Core</span>
            <i />
            <b>{active.backendLabel}</b>
          </div>

          <div className="patchbay__head">
            <div>
              <span className="mono-tag">TARGET PLATFORM</span>
              <h3>{active.name}</h3>
            </div>
            <span className="patchbay__pkg">{active.pkg}</span>
          </div>

          <dl className="patchbay__specs">
            <div>
              <dt>支持后端</dt>
              <dd>{active.backendLabel}</dd>
            </div>
            <div>
              <dt>上层 API</dt>
              <dd>{active.api}</dd>
            </div>
          </dl>

          <p className="patchbay__note">{active.note}</p>

          <div className="patchbay__install">
            <div className="patchbay__install-top">
              <span>引入方式 · {active.name}</span>
              <button type="button" onClick={onCopy}>
                {copied ? "已复制 ✓" : "复制"}
              </button>
            </div>
            <code>{active.install}</code>
          </div>

          <a className="text-link" href={links.docs} target="_blank" rel="noreferrer">
            阅读后端与架构设计文档 ↗
          </a>
        </div>
      </div>

      {/* Hairline-divided Toolchain Index */}
      <div className="toolchain-band">
        <div className="toolchain-band__head">
          <span className="mono-tag">COMPANION TOOLCHAIN</span>
          <h3>与运行时同版本的配套工具</h3>
        </div>
        <div className="toolchain-grid">
          {TOOLCHAIN.map((tool) => (
            <article className="toolchain-item" key={tool.name}>
              <div className="toolchain-item__top">
                <code>{tool.name}</code>
                <span>{tool.role}</span>
              </div>
              <p>{tool.desc}</p>
            </article>
          ))}
        </div>
      </div>

      {/* Filterable glTF 2.0 Extension Index */}
      <div className="gltf-index">
        <div className="gltf-index__head">
          <div>
            <span className="mono-tag">GLTF 2.0 EXTENSIONS</span>
            <h3>完整支持 {GLTF_EXTENSIONS.length} 项官方扩展</h3>
          </div>
          <div className="gltf-index__filters" role="group" aria-label="筛选 glTF 2.0 扩展分类">
            {(
              [
                ["all", `全部 ${GLTF_EXTENSIONS.length}`],
                ["optics", "光学材质"],
                ["geometry", "几何与压缩"],
                ["scene", "灯光与变体"],
              ] as const
            ).map(([cat, label]) => (
              <button
                key={cat}
                id={`gltf-filter-${cat}`}
                type="button"
                aria-pressed={extFilter === cat}
                className={extFilter === cat ? "is-active" : ""}
                onClick={() => setExtFilter(cat)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <ul className="gltf-chips">
          {filteredExts.map((ext) => (
            <li key={ext.name}>
              <code>{ext.name}</code>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
