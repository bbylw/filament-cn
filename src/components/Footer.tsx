import { links, sections } from "../lib/site";
import { FilamentMark } from "./FilamentEmblem";

type FooterProps = {
  kelvin: number;
};

export function Footer({ kelvin }: FooterProps) {
  return (
    <footer className="footer">
      <div className="shell">
        <div className="footer__crest">
          <FilamentMark className="footer__mark" kelvin={kelvin} />
          <p className="footer__statement">一根灯丝，点亮物理世界。</p>
        </div>

        <div className="footer__grid">
          <nav className="footer__col" aria-label="页内章节">
            <h3>章节导览</h3>
            <a href="#top">钨丝光学剧场</a>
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
              材质系统参考
            </a>
            <a href={links.materialProperties} target="_blank" rel="noreferrer">
              材质参数速查表
            </a>
            <a href={links.api} target="_blank" rel="noreferrer">
              API 深度手册
            </a>
            <a href={links.samples} target="_blank" rel="noreferrer">
              示例工程源码
            </a>
          </nav>

          <div className="footer__col" aria-label="许可声明">
            <h3>开源与许可</h3>
            <p>Filament 引擎与示例资产遵循 Apache-2.0 协议；FlightHelmet 模型版权归原作者所有。</p>
            <p>本中文导览站点源码采用 MIT 许可。</p>
            <div className="footer__links-inline">
              <a href={links.github} target="_blank" rel="noreferrer">
                GitHub
              </a>
              <a href={links.license} target="_blank" rel="noreferrer">
                Apache-2.0
              </a>
            </div>
          </div>
        </div>

        <div className="footer__wordmark" aria-hidden="true">
          FILAMENT
        </div>

        <div className="footer__bar">
          <span>Google Filament v1.82.0 · Incandescent Optics</span>
          <a href="#top">回到顶部 ↑</a>
        </div>
      </div>
    </footer>
  );
}
