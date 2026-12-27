import { useEffect, useRef, useState } from "react";
import { links, sections, type SectionId } from "../lib/site";
import { kelvinHex } from "../lib/ggxSphere";
import { LogoMark } from "./Logo";

type HeaderProps = {
  active: SectionId | null;
  kelvin: number;
};

export function Header({ active, kelvin }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) return;
    const mq = window.matchMedia("(min-width: 1025px)");
    const closeOnDesktop = () => {
      if (mq.matches) setOpen(false);
    };
    mq.addEventListener("change", closeOnDesktop);
    return () => mq.removeEventListener("change", closeOnDesktop);
  }, [open]);

  return (
    <>
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      <header className={`masthead${scrolled || open ? " is-solid" : ""}`}>
        <div className="masthead__inner">
          <a className="brand" href="#top" aria-label="Filament 首页">
            <LogoMark className="brand__mark" />
            <span className="brand__name">Filament</span>
            <span className="brand__ver">1.82.0</span>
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
            <span className="thermal-badge" title="首屏主光当前色温">
              <i
                aria-hidden="true"
                style={{
                  background: kelvinHex(kelvin),
                  boxShadow: `0 0 10px ${kelvinHex(kelvin)}`,
                }}
              />
              {Math.round(kelvin)} K
            </span>
            <a className="masthead__gh" href={links.github} target="_blank" rel="noreferrer">
              GitHub
            </a>
            <button
              ref={toggleRef}
              type="button"
              className={`menu-btn${open ? " is-open" : ""}`}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "关闭菜单" : "打开菜单"}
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
        <div className="mobile-drawer" id="mobile-menu">
          <nav aria-label="移动端章节导航">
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
