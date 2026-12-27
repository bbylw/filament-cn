import { useState, type KeyboardEvent } from "react";
import { CodeBlock } from "./CodeBlock";

type TargetId = "android" | "ios" | "cpp" | "web";

type Target = {
  id: TargetId;
  label: string;
  command: string;
  commandLabel: string;
  codeLabel: string;
  code: string;
  note: string;
};

const targets: Target[] = [
  {
    id: "android",
    label: "Android",
    command: 'implementation("com.google.android.filament:filament-android:1.82.0")',
    commandLabel: "GRADLE / KOTLIN DSL",
    codeLabel: "LIFECYCLE / KOTLIN",
    code: `val engine = Engine.create()
val renderer = engine.createRenderer()
val view = engine.createView()
val scene = engine.createScene()
val camera = engine.createCamera(EntityManager.get().create())

view.camera = camera
view.scene = scene
renderer.render(view)`,
    note: "Vulkan 与 OpenGL ES 3.0+ · Java / JNI 绑定",
  },
  {
    id: "ios",
    label: "iOS",
    command: "pod 'Filament', '~> 1.82.0'",
    commandLabel: "COCOAPODS",
    codeLabel: "LIFECYCLE / SWIFT",
    code: `let engine = Engine.create()
let renderer = engine.createRenderer()
let view = engine.createView()
let scene = engine.createScene()
let camera = engine.createCamera(engine.entityManager.create())

view.camera = camera
view.scene = scene
renderer.render(view)`,
    note: "Metal · Swift 与 C++ 互操作",
  },
  {
    id: "cpp",
    label: "C++",
    command: "find_package(filament REQUIRED)",
    commandLabel: "CMAKE",
    codeLabel: "LIFECYCLE / C++",
    code: `#include <filament/Engine.h>
#include <filament/Renderer.h>
#include <filament/View.h>
#include <filament/Scene.h>

using namespace filament;

Engine* engine = Engine::Builder()
    .backend(backend::Backend::VULKAN)
    .build();
Renderer* renderer = engine->createRenderer();
View* view = engine->createView();
Scene* scene = engine->createScene();`,
    note: "Vulkan · OpenGL 4.1+ · 原生 C++17",
  },
  {
    id: "web",
    label: "Web",
    command: "filament.js + filament.wasm / v1.82.0",
    commandLabel: "OFFICIAL WEB BUILD",
    codeLabel: "LIFECYCLE / JAVASCRIPT",
    code: `await Filament.init(["scene.gltf", "ibl.ktx"]);

const engine = Filament.Engine.create(canvas);
const scene = engine.createScene();
const view = engine.createView();
const renderer = engine.createRenderer();

view.setScene(scene);
renderer.render(view);`,
    note: "WebGL 2 与 WebGPU · JavaScript 绑定",
  },
];

export function QuickStart() {
  const [active, setActive] = useState<TargetId>("android");
  const target = targets.find((item) => item.id === active) ?? targets[0];

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const index = targets.findIndex((item) => item.id === active);
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const next = targets[(index + direction + targets.length) % targets.length];
    setActive(next.id);
    document.getElementById(`quickstart-tab-${next.id}`)?.focus();
  };

  return (
    <div className="quickstart">
      <div className="quickstart__tabs" role="tablist" aria-label="平台入门">
        {targets.map((item) => (
          <button
            key={item.id}
            id={`quickstart-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={active === item.id}
            aria-controls="quickstart-panel"
            tabIndex={active === item.id ? 0 : -1}
            className={active === item.id ? "is-active" : ""}
            onClick={() => setActive(item.id)}
            onKeyDown={onTabKeyDown}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div
        id="quickstart-panel"
        className="quickstart__panel"
        role="tabpanel"
        aria-labelledby={`quickstart-tab-${target.id}`}
      >
        <CodeBlock code={target.command} label={target.commandLabel} />
        <CodeBlock code={target.code} label={target.codeLabel} />
        <p className="quickstart__note">{target.note}</p>
      </div>
    </div>
  );
}
