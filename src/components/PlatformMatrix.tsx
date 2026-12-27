import { useState, type CSSProperties } from "react";
import { links } from "../lib/site";

type PlatformId = "android" | "ios" | "macos" | "linux" | "windows" | "web";
type BackendId = "vulkan" | "metal" | "opengl" | "web";

type PlatformItem = {
  id: PlatformId;
  name: string;
  cn: string;
  backends: BackendId[];
  primary: BackendId;
  backendLabel: string;
  api: string;
  packageLabel: string;
  install: string;
  note: string;
};

const BACKENDS: { id: BackendId; name: string; detail: string }[] = [
  { id: "vulkan", name: "Vulkan 1.0", detail: "显式管线与命令缓冲" },
  { id: "metal", name: "Metal", detail: "Apple GPU 原生驱动" },
  { id: "opengl", name: "OpenGL ES 3 / GL 4.1", detail: "广泛兼容的图形入口" },
  { id: "web", name: "WebGL 2 / WebGPU", detail: "WASM 编译到浏览器" },
];

const PLATFORMS: PlatformItem[] = [
  {
    id: "android",
    name: "Android",
    cn: "安卓原生",
    backends: ["vulkan", "opengl"],
    primary: "vulkan",
    backendLabel: "Vulkan · OpenGL ES 3.0+",
    api: "Kotlin / Java · JNI · Filament Android",
    packageLabel: "Maven Central",
    install: 'implementation("com.google.android.filament:filament-android:1.82.0")',
    note: "提供 filament-android 核心包与 gltfio、filamat、filament-utils 组件包，覆盖 AR 与车载 HMI。",
  },
  {
    id: "ios",
    name: "iOS",
    cn: "苹果移动平台",
    backends: ["metal"],
    primary: "metal",
    backendLabel: "Metal",
    api: "Swift / Objective-C++ · C++",
    packageLabel: "CocoaPods",
    install: "pod 'Filament', '~> 1.82.0'",
    note: "在 Metal 上直接运行同一套材质与光照定义，支持 EDR 高动态范围显示与 Xcode GPU 调试。",
  },
  {
    id: "macos",
    name: "macOS",
    cn: "苹果桌面",
    backends: ["metal"],
    primary: "metal",
    backendLabel: "Metal",
    api: "C++17 · Cocoa / Metal 交换链",
    packageLabel: "CMake / 源码构建",
    install: "cmake -B build -G Ninja -DCMAKE_BUILD_TYPE=Release && cmake --build build",
    note: "与 iOS 共享 Metal 后端代码路径，桌面窗口与离屏渲染共用同一套引擎对象模型。",
  },
  {
    id: "linux",
    name: "Linux",
    cn: "桌面与工作站",
    backends: ["vulkan", "opengl"],
    primary: "vulkan",
    backendLabel: "Vulkan 1.0 · OpenGL 4.1+",
    api: "C++17 · GLFW / SDL / X11 / Wayland",
    packageLabel: "CMake",
    install: "./build/samples/gltf_viewer path/to/model.gltf",
    note: "内置 gltf_viewer、material_sandbox 等示例工具，方便在写应用前先验证材质与 IBL。",
  },
  {
    id: "windows",
    name: "Windows",
    cn: "Windows 桌面",
    backends: ["vulkan", "opengl"],
    primary: "vulkan",
    backendLabel: "Vulkan · OpenGL",
    api: "C++17 · Win32 交换链",
    packageLabel: "CMake",
    install: 'cmake -S . -B build -G "Visual Studio 17 2022" -A x64',
    note: "支持 MSVC 原生构建，Filament 引擎本身保持跨平台 API 一致。",
  },
  {
    id: "web",
    name: "Web",
    cn: "浏览器",
    backends: ["web", "opengl"],
    primary: "web",
    backendLabel: "WebGL 2 · WebGPU",
    api: "JavaScript · Emscripten WASM",
    packageLabel: "官方 npm / Web 构建",
    install: "npm install filament",
    note: "C++ 核心编译为约 4 MB 的 WebAssembly 模块，页面无需插件即可跑实时 PBR 与 glTF 模型。",
  },
];

export function PlatformMatrix() {
  const [activeId, setActiveId] = useState<PlatformId>("web");
  const [copied, setCopied] = useState(false);
  const active = PLATFORMS.find((p) => p.id === activeId) ?? PLATFORMS[0];

  const activeBackend = (id: BackendId) => active.backends.includes(id);

  // SVG mapping positions
  const backendY: Record<BackendId, number> = { vulkan: 74, metal: 164, opengl: 254, web: 344 };
  const platY: Record<PlatformId, number> = {
    android: 44,
    ios: 112,
    macos: 180,
    linux: 248,
    windows: 316,
    web: 384,
  };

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
    <div className="platform-lab">
      <div className="platform-lab__selector" role="group" aria-label="选择平台">
        {PLATFORMS.map((p, i) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={activeId === p.id}
            className={`platform-btn${activeId === p.id ? " is-active" : ""}`}
            onClick={() => setActiveId(p.id)}
          >
            <span className="platform-btn__no">0{i + 1}</span>
            <span className="platform-btn__name">{p.name}</span>
            <span className="platform-btn__cn">{p.cn}</span>
          </button>
        ))}
      </div>

      <div className="platform-lab__stage">
        <div className="backend-map">
          <div className="backend-map__legend">
            <span>FILAMENT C++17 内核</span>
            <span>图形后端 BACKEND</span>
            <span>目标平台</span>
          </div>
          <svg
            viewBox="0 0 760 430"
            role="img"
            aria-label={`后端映射图：${active.name} 使用 ${active.backendLabel}`}
          >
            <defs>
              <linearGradient id="bus-grad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#ffb35c" stopOpacity="0.9" />
                <stop offset="1" stopColor="#6cc8ff" stopOpacity="0.95" />
              </linearGradient>
            </defs>

            {/* Core block */}
            <rect x="22" y="118" width="142" height="178" rx="10" className="map-core" />
            <text x="93" y="188" textAnchor="middle" className="map-core-title">
              FILAMENT
            </text>
            <text x="93" y="212" textAnchor="middle" className="map-core-sub">
              C++17 ENGINE
            </text>
            <text x="93" y="248" textAnchor="middle" className="map-core-mono">
              IBL · BRDF · HDR
            </text>
            <text x="93" y="270" textAnchor="middle" className="map-core-mono">
              1.82.0
            </text>

            {/* Bus from core to spine */}
            <path
              d="M164 207 H222 V74 V344"
              fill="none"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="2"
            />
            <path d="M164 207 H222" fill="none" stroke="url(#bus-grad)" strokeWidth="3" />

            {/* Backend nodes & wires */}
            {BACKENDS.map((b) => {
              const y = backendY[b.id];
              const lit = activeBackend(b.id);
              return (
                <g key={b.id} className={lit ? "map-link is-lit" : "map-link"}>
                  <path
                    d={`M222 ${y} H266`}
                    fill="none"
                    stroke={lit ? "url(#bus-grad)" : "rgba(255,255,255,0.12)"}
                    strokeWidth={lit ? 2.6 : 1.5}
                  />
                  <rect
                    x="266"
                    y={y - 31}
                    width="196"
                    height="62"
                    rx="8"
                    className={lit ? "map-node is-lit" : "map-node"}
                  />
                  <text
                    x="282"
                    y={y - 4}
                    className={lit ? "map-node-title is-lit" : "map-node-title"}
                  >
                    {b.name}
                  </text>
                  <text x="282" y={y + 16} className="map-node-sub">
                    {b.detail}
                  </text>
                </g>
              );
            })}

            {/* Wires from each active backend node to the selected platform target */}
            {BACKENDS.map((b) => {
              if (!activeBackend(b.id)) return null;
              const by = backendY[b.id];
              const ty = platY[active.id];
              const isPrimary = b.id === active.primary;
              return (
                <path
                  key={`${active.id}-${b.id}`}
                  d={`M462 ${by} C536 ${by} 528 ${ty} 604 ${ty}`}
                  fill="none"
                  stroke={isPrimary ? "url(#bus-grad)" : "rgba(108, 200, 255, 0.38)"}
                  strokeWidth={isPrimary ? 3.2 : 1.6}
                  strokeDasharray={isPrimary ? "none" : "4 5"}
                />
              );
            })}

            {PLATFORMS.map((p) => {
              const y = platY[p.id];
              const isCurrent = p.id === active.id;
              return (
                <g
                  key={p.id}
                  onClick={() => setActiveId(p.id)}
                  className="map-target"
                  role="button"
                  tabIndex={0}
                  aria-label={`选择平台 ${p.name}`}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setActiveId(p.id);
                    }
                  }}
                >
                  <rect
                    x="604"
                    y={y - 24}
                    width="134"
                    height="48"
                    rx="8"
                    className={isCurrent ? "map-target-box is-active" : "map-target-box"}
                  />
                  <circle
                    cx="626"
                    cy={y}
                    r="4"
                    fill={isCurrent ? "#ffb35c" : "rgba(255,255,255,0.25)"}
                  />
                  <text
                    x="640"
                    y={y + 5}
                    className={isCurrent ? "map-target-text is-active" : "map-target-text"}
                  >
                    {p.name}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="platform-info">
          <div className="platform-flow-mobile" aria-hidden="true">
            <span>Filament C++17</span>
            <i />
            <b>{active.backendLabel}</b>
          </div>

          <div className="platform-info__head">
            <div>
              <span className="platform-info__kicker">SELECTED TARGET</span>
              <h3>{active.name}</h3>
            </div>
            <span className="platform-info__badge">{active.packageLabel}</span>
          </div>
          <dl className="platform-info__specs">
            <div>
              <dt>图形后端</dt>
              <dd>{active.backendLabel}</dd>
            </div>
            <div>
              <dt>开发接口</dt>
              <dd>{active.api}</dd>
            </div>
          </dl>
          <p className="platform-info__note">{active.note}</p>

          <div className="platform-info__code">
            <div>
              <span>引入方式 · {active.name}</span>
              <button type="button" onClick={onCopy}>
                {copied ? "已复制 ✓" : "复制"}
              </button>
            </div>
            <code>{active.install}</code>
          </div>
        </div>
      </div>

      <div
        className="platform-lab__strip"
        style={{ "--active-count": active.backends.length } as CSSProperties}
      >
        <span>同一套 .mat 材质描述，经 matc 编译为 Metal 与 SPIR-V 着色器变体</span>
        <a href={links.docs} target="_blank" rel="noreferrer">
          查看后端架构文档
        </a>
      </div>
    </div>
  );
}
