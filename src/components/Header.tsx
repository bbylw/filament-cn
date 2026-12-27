import { useEffect, useState } from "react";
import { links, sections, type SectionId } from "../lib/site";
import { LogoMark } from "./Logo";

type HeaderProps = {
  active: SectionId;
};

export function Header({ active }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [onDark, setOnDark] = useState(true);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const offset = window.scrollY;
      const hero = document.querySelector<HTMLElement>(".hero");
      setScrolled(offset > 18);
      setOnDark(offset < (hero?.offsetHeight ?? window.innerHeight) - 84);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      <header
        className={`site-header${scrolled ? " is-scrolled" : ""}${onDark ? " is-on-dark" : ""}${open ? " is-open" : ""}`}
      >
        <div className="shell site-header__inner">
          <a className="brand" href="#top" aria-label="Filament 首页">
            <LogoMark className="brand__mark" />
            <span className="brand__text">
              <span className="brand__type">Filament</span>
              <span className="brand__sub">GOOGLE / OPEN SOURCE</span>
            </span>
          </a>

          <nav className="site-nav" aria-label="主导航">
            {sections.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className={active === section.id ? "is-active" : ""}
                aria-current={active === section.id ? "true" : undefined}
              >
                <span className="site-nav__index">{section.index}</span>
                {section.label}
              </a>
            ))}
          </nav>

          <div className="site-header__actions">
            <a className="header-link" href={links.github} target="_blank" rel="noreferrer">
              GitHub
            </a>
            <button
              className={`menu-toggle${open ? " is-open" : ""}`}
              type="button"
              aria-label={open ? "关闭菜单" : "打开菜单"}
              aria-expanded={open}
              aria-controls="mobile-menu"
              onClick={() => setOpen((value) => !value)}
            >
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>

      <div id="mobile-menu" className={`mobile-menu${open ? " is-open" : ""}`} aria-hidden={!open}>
        <div className="mobile-menu__top">
          <span className="mono-label">INDEX / 2026</span>
          <span className="mono-label">FILAMENT</span>
        </div>
        <nav className="mobile-menu__nav" aria-label="移动端导航">
          {sections.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              onClick={() => setOpen(false)}
              tabIndex={open ? 0 : -1}
            >
              <span>{section.index}</span>
              <strong>{section.label}</strong>
            </a>
          ))}
        </nav>
        <div className="mobile-menu__bottom">
          <a href={links.github} target="_blank" rel="noreferrer" tabIndex={open ? 0 : -1}>
            GitHub
          </a>
          <a href={links.docs} target="_blank" rel="noreferrer" tabIndex={open ? 0 : -1}>
            Documentation
          </a>
          <p>GOOGLE / APACHE-2.0 / v1.82.0</p>
        </div>
      </div>
    </>
  );
}
