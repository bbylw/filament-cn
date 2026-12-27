import { useEffect, useRef, useState } from "react";
import { ILLUMINANT_ORDER, ILLUMINANTS, kelvinToHex, type IlluminantPresetId } from "../lib/optics";
import { links, sections, type SectionId } from "../lib/site";
import { FilamentMark } from "./FilamentEmblem";

type HeaderProps = {
  active: SectionId | null;
  kelvin: number;
  preset: IlluminantPresetId;
  onCyclePreset: () => void;
};

export function Header({ active, kelvin, preset, onCyclePreset }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1025px)");
    const closeOnDesktop = () => {
      if (mq.matches) setOpen(false);
    };
    mq.addEventListener("change", closeOnDesktop);
    return () => mq.removeEventListener("change", closeOnDesktop);
  }, []);

  const nextPresetId =
    ILLUMINANT_ORDER[(ILLUMINANT_ORDER.indexOf(preset) + 1) % ILLUMINANT_ORDER.length];
  const color = kelvinToHex(kelvin);

  return (
    <>
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      <header className={`masthead${scrolled || open ? " is-solid" : ""}`}>
        <div className="masthead__inner">
          <a className="brand" href="#top" aria-label="Filament 首页">
            <FilamentMark className="brand__mark" kelvin={kelvin} />
            <span className="brand__name">Filament</span>
            <span className="brand__ver">v1.82</span>
          </a>

          <nav className="masthead__nav" aria-label="章节导航">
            {sections.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className={active === s.id ? "is-active" : ""}
                aria-current={active === s.id ? "true" : undefined}
              >
                <small>{s.index}</small>
                {s.label}
              </a>
            ))}
          </nav>

          <div className="masthead__right">
            <button
              type="button"
              id="header-kelvin-cycle"
              className="kelvin-cycle"
              onClick={onCyclePreset}
              title={`点击切换光源（下一个：${ILLUMINANTS[nextPresetId].label} ${ILLUMINANTS[nextPresetId].kelvin}K）`}
              aria-label={`当前色温 ${Math.round(kelvin)}K，点击切换到${ILLUMINANTS[nextPresetId].label}`}
            >
              <i aria-hidden="true" style={{ background: color, boxShadow: `0 0 10px ${color}` }} />
              <span>{Math.round(kelvin)}K</span>
            </button>

            <a className="masthead__gh" href={links.github} target="_blank" rel="noreferrer">
              GitHub
            </a>

            <button
              ref={toggleRef}
              type="button"
              id="mobile-menu-toggle"
              className={`menu-btn${open ? " is-open" : ""}`}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "关闭导航菜单" : "打开导航菜单"}
              onClick={() => setOpen((v) => !v)}
            >
              <span aria-hidden="true">
                <i />
                <i />
              </span>
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div
          className="mobile-drawer"
          id="mobile-menu"
          role="dialog"
          aria-modal="true"
          aria-label="移动端章节导航"
        >
          <nav>
            {sections.map((s) => (
              <a key={s.id} href={`#${s.id}`} onClick={() => setOpen(false)}>
                <span className="mono">{s.index}</span>
                <strong>{s.label}</strong>
                <em>{s.en}</em>
              </a>
            ))}
          </nav>
          <div className="mobile-drawer__links">
            <a href={links.github} target="_blank" rel="noreferrer">
              GitHub
            </a>
            <a href={links.docs} target="_blank" rel="noreferrer">
              官方文档
            </a>
          </div>
        </div>
      )}
    </>
  );
}
