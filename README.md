# Filament

Filament 是 Google 开源的实时 PBR 渲染引擎。这个项目以「SPECTRAL OPTICS / 光谱暗房」为视觉概念：深黑光学暗室中以物理色温（2000K–10000K）与环境光、曝光、色调映射为线索，把光与材质做成可直接实验的交互台。首屏用官方 Filament WebAssembly 实时渲染 FlightHelmet，并配有 GGX 微表面方程实时光线追踪材质球。

## 技术栈

- **Vite+** 1.12.0
- **React** 19.3.1 + TypeScript 7.1.2
- **Filament** 1.82.0 官方 Web 构建（`filament.js` / `filament.wasm`）
- **pnpm** 12.31.0 / Node.js 26
- Instrument Serif、Instrument Sans、JetBrains Mono，以及按页面字符裁剪的 Noto Serif CJK SC 子集

## 本地开发

```bash
pnpm install
pnpm dev
```

生产构建与类型检查：

```bash
pnpm build
pnpm preview
```

## 页面结构

- 首屏：SPECTRAL OPTICS 光学暗室，Filament 实时渲染 FlightHelmet，支持 4 组光源预设、色温、主光/环境光、方位角、EV 曝光与 ACES / AgX / PBR Neutral / Filmic 色调映射调节；未开启 WebGL 2 时展示官方渲染帧的光照模拟
- 成像管线：Bistro 官方场景交互式四阶段拆解（材质、聚类光照、阴影与 IBL、HDR 色调映射）
- 材质光学：由 Cook-Torrance GGX 微表面方程在 CPU 上逐像素求解的光线追踪材质球，支持金属度、粗糙度、清漆、绒光、次表面、虹彩与各向异性实时调节，并同步生成 `.mat` 代码
- 跨端后端：Android、iOS、macOS、Linux、Windows、Web 到 Vulkan / Metal / OpenGL / WebGL 的交互式路由拓扑图与安装坐标
- 版本：v1.82.0 的 SRE 常量、VSM 变体过滤、SkipFrameHint 与 SPIR-V 体积优化
- 入门：Android、iOS、C++、Web 的依赖与生命周期代码

## 部署

推送到 `main` 后由 GitHub Actions 构建并部署到 GitHub Pages，自定义域为 `filament.ndjp.net`。站点使用相对基路径，既可在自定义域根路径访问，也可在 Pages 子路径下工作。

## 素材与许可

- Filament 运行时、FlightHelmet 模型、Bistro 渲染图来自 [google/filament](https://github.com/google/filament)，遵循 Apache-2.0；示例素材版权归原作者所有。
- 站点代码以 MIT 许可发布，见 [LICENSE](./LICENSE)。
- 页面未使用 AI 生成图片。
