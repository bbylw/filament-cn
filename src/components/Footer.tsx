import { links, sections } from "../lib/site";
import { LogoMark } from "./Logo";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="shell">
        <div className="site-footer__top">
          <div className="site-footer__brand">
            <LogoMark className="site-footer__mark" />
            <div>
              <p className="site-footer__statement">把光，校准成帧。</p>
              <p className="site-footer__note">
                Google 开源的实时 PBR 渲染引擎。Apache-2.0 许可，内容依据 v1.82.0 整理。
              </p>
            </div>
          </div>

          <div className="site-footer__nav">
            <div>
              <span className="mono-label">INDEX</span>
              {sections.map((section) => (
                <a key={section.id} href={`#${section.id}`}>
                  {section.index} / {section.label}
                </a>
              ))}
            </div>
            <div>
              <span className="mono-label">RESOURCES</span>
              <a href={links.docs} target="_blank" rel="noreferrer">
                官方文档
              </a>
              <a href={links.github} target="_blank" rel="noreferrer">
                GitHub
              </a>
              <a href={links.releaseNotes} target="_blank" rel="noreferrer">
                Release Notes
              </a>
              <a href={links.api} target="_blank" rel="noreferrer">
                API Reference
              </a>
            </div>
            <div>
              <span className="mono-label">COLOPHON</span>
              <p>Vite+ / React</p>
              <p>Filament 1.82.0</p>
              <p>Instrument / Noto Serif</p>
              <a href={links.siteRepo} target="_blank" rel="noreferrer">
                Site source
              </a>
            </div>
          </div>
        </div>

        <div className="site-footer__wordmark" aria-hidden="true">
          <img
            src="./images/filament-logo-light.png"
            alt=""
            width="1002"
            height="1287"
            loading="lazy"
          />
        </div>

        <div className="site-footer__bottom">
          <span>GOOGLE / OPEN SOURCE / APACHE-2.0</span>
          <span>2026 / LIGHT BENCH</span>
          <a href="#top">回到顶部</a>
        </div>
      </div>
    </footer>
  );
}
