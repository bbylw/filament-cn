import { sections, type SectionId } from "../lib/site";

type SectionRailProps = {
  active: SectionId;
};

export function SectionRail({ active }: SectionRailProps) {
  const activeIndex = Math.max(
    0,
    sections.findIndex((section) => section.id === active),
  );
  const progress = (activeIndex + 1) / sections.length;

  return (
    <aside className="section-rail" aria-label="章节导航">
      <div className="section-rail__meta">
        <span className="mono-label">INDEX</span>
        <span className="mono-label">01—06</span>
      </div>
      <div className="section-rail__body">
        <div className="section-rail__track" aria-hidden="true">
          <span style={{ transform: `scaleY(${progress})` }} />
        </div>
        <nav>
          {sections.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className={active === section.id ? "is-active" : ""}
              aria-current={active === section.id ? "true" : undefined}
            >
              <span className="section-rail__dot" aria-hidden="true" />
              <span className="section-rail__index">{section.index}</span>
              <span className="section-rail__label">{section.label}</span>
            </a>
          ))}
        </nav>
      </div>
      <span className="section-rail__end mono-label">END</span>
    </aside>
  );
}
