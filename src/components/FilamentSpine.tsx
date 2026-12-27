import { useEffect, useState } from "react";
import { sections, type SectionId } from "../lib/site";

type FilamentSpineProps = {
  active: SectionId | null;
};

const NODES: Array<{ id: SectionId | "top"; label: string; short: string }> = [
  { id: "top", label: "回到钨丝剧场首屏", short: "00" },
  ...sections.map((s) => ({ id: s.id, label: `跳转到${s.label}`, short: s.index })),
];

export function FilamentSpine({ active }: FilamentSpineProps) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const update = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setProgress(Math.min(1, Math.max(0, window.scrollY / max)));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const currentId = active ?? "top";
  const currentIdx = NODES.findIndex((n) => n.id === currentId);

  return (
    <aside className="filament-spine" aria-label="章节进度灯丝">
      <div className="filament-spine__track" aria-hidden="true">
        <div
          className="filament-spine__wire"
          style={{ transform: `scaleY(${progress.toFixed(4)})` }}
        />
      </div>
      <nav className="filament-spine__nodes" aria-label="快速章节跳转">
        {NODES.map((node, index) => {
          const isCurrent = node.id === currentId;
          const isLit = index <= currentIdx || progress >= index / (NODES.length - 1) - 0.04;
          return (
            <a
              key={node.id}
              href={`#${node.id}`}
              aria-label={node.label}
              aria-current={isCurrent ? "location" : undefined}
              className={`filament-spine__node${isLit ? " is-lit" : ""}${isCurrent ? " is-current" : ""}`}
            >
              <i aria-hidden="true" />
              <span>{node.short}</span>
            </a>
          );
        })}
      </nav>
    </aside>
  );
}
