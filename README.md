# Filament

Filament 是 Google 开源的实时 PBR 渲染引擎。这个项目以「LIGHT BENCH / 光学校准台」为视觉概念：首屏用官方 Filament WebAssembly 运行时实时渲染 FlightHelmet，右侧灯控台可调主光、环境与色温；正文把光照、材质、平台与版本信息组织成一套可浏览的物理叙事。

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

- 首屏：LIGHT BENCH 光室，Filament 实时渲染的 FlightHelmet，可拖动旋转、滚轮缩放、切换三种光照，并实时调整主光、环境光与色温
- 引擎：小运行时、物理正确、跨平台三条设计约束，配有 BRDF 光路图
- 渲染：Bistro 官方示例、Clustered Forward、PBR、阴影与 HDR 后处理
- 材质：金属、清漆、布料、次表面四种材质模型、CSS 材质球与 `.mat` 代码
- 平台：Android、iOS、Linux、macOS、Windows、Web 与后端矩阵，配有平台线稿标识
- 版本：v1.82.0 的 SRE 常量、VSM 变体过滤、SkipFrameHint 与 SPIR-V 体积优化
- 入门：Android、iOS、C++、Web 的依赖与生命周期代码

## 部署

推送到 `main` 后由 GitHub Actions 构建并部署到 GitHub Pages，自定义域为 `filament.ndjp.net`。站点使用相对基路径，既可在自定义域根路径访问，也可在 Pages 子路径下工作。

## 素材与许可

- Filament 运行时、FlightHelmet 模型、Bistro 渲染图来自 [google/filament](https://github.com/google/filament)，遵循 Apache-2.0；示例素材版权归原作者所有。
- 站点代码以 MIT 许可发布，见 [LICENSE](./LICENSE)。
- 页面未使用 AI 生成图片。
