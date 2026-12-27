import { links, sections } from "../lib/site";
import { LogoMark } from "./Logo";

export function Footer() {
  return (
    <footer className="footer">
      <div className="shell">
        <div className="footer__grid">
          <div className="footer__brand">
            <a className="brand" href="#top" aria-label="回到首屏">
              <LogoMark className="brand__mark" />
              <span className="brand__name">Filament</span>
            </a>
            <p className="footer__statement">让光，服从物理。</p>
            <p className="footer__desc">
              Google 开源实时 PBR 渲染引擎导览。材质球预览在本页使用 GGX
              微表面方程实时求解，首屏三维模型由 Filament WebAssembly 驱动。
            </p>
          </div>

          <nav className="footer__col" aria-label="页内章节">
            <h3>章节目录</h3>
            <a href="#top">首屏光照实验</a>
            {sections.map((s) => (
              <a key={s.id} href={`#${s.id}`}>
                {s.label}
              </a>
            ))}
          </nav>

          <nav className="footer__col" aria-label="官方资源">
            <h3>官方资源</h3>
            <a href={links.docs} target="_blank" rel="noreferrer">
              官方文档中心
            </a>
            <a href={links.materials} target="_blank" rel="noreferrer">
              材质系统文档
            </a>
            <a href={links.api} target="_blank" rel="noreferrer">
              API 参考手册
            </a>
            <a href={links.samples} target="_blank" rel="noreferrer">
              示例工程源码
            </a>
            <a href={links.github} target="_blank" rel="noreferrer">
              GitHub 项目
            </a>
          </nav>

          <div className="footer__col" aria-label="许可信息">
            <h3>许可与声明</h3>
            <p>引擎与示例素材：Apache-2.0（FlightHelmet 素材版权归原作者所有）。</p>
            <p>网站代码：MIT 许可。</p>
            <a href={links.license} target="_blank" rel="noreferrer">
              查看 Apache-2.0 全文
            </a>
          </div>
        </div>

        <div className="footer__wordmark" aria-hidden="true">
          FILAMENT
        </div>

        <div className="footer__bar">
          <span>Filament v1.82.0 · Apache-2.0</span>
          <a href="#top">回到顶部</a>
        </div>
      </div>
    </footer>
  );
}
