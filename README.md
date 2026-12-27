# Filament

[![Android Build Status](https://github.com/google/filament/actions/workflows/status-android.yml/badge.svg)](https://github.com/google/filament/actions/workflows/status-android.yml)
[![iOS Build Status](https://github.com/google/filament/actions/workflows/status-ios.yml/badge.svg)](https://github.com/google/filament/actions/workflows/status-ios.yml)
[![Linux Build Status](https://github.com/google/filament/actions/workflows/status-linux.yml/badge.svg)](https://github.com/google/filament/actions/workflows/status-linux.yml)
[![macOS Build Status](https://github.com/google/filament/actions/workflows/status-macos.yml/badge.svg)](https://github.com/google/filament/actions/workflows/status-macos.yml)
[![Windows Build Status](https://github.com/google/filament/actions/workflows/status-windows.yml/badge.svg)](https://github.com/google/filament/actions/workflows/status-windows.yml)
[![Web Build Status](https://github.com/google/filament/actions/workflows/status-web.yml/badge.svg)](https://github.com/google/filament/actions/workflows/status-web.yml)

Filament 是一个面向 Android、iOS、Linux、macOS、Windows 和 WASM 的实时基于物理的渲染（PBR）引擎。
它的设计目标是在 Android 上尽可能小巧、尽可能高效。

## 下载

[下载 Filament 发布版本](https://github.com/google/filament/releases) 以获取稳定构建。
Filament 发布压缩包中包含了生成资源所必需的宿主机端工具。

请确保始终使用与运行时库相同版本的工具。这一点对于 `matc`（材质编译器）尤为重要。

如果你更愿意自行构建 Filament，请参阅我们的 [构建手册](https://github.com/google/filament/blob/main/BUILDING.md)。

### Android

Android 项目只需将 Filament 库声明为 Maven 依赖即可：

```gradle
repositories {
    // ...
    mavenCentral()
}

dependencies {
    implementation 'com.google.android.filament:filament-android:1.82.0'
}
```

以下是 `com.google.android.filament` group 下所有可用的库：

| Artifact      | Description   |
| ------------- | ------------- |
| [![filament-android](https://img.shields.io/maven-central/v/com.google.android.filament/filament-android?label=filament-android&color=green)](https://mvnrepository.com/artifact/com.google.android.filament/filament-android)  | Filament 渲染引擎本体。 |
| [![filament-android-debug](https://img.shields.io/maven-central/v/com.google.android.filament/filament-android-debug?label=filament-android-debug&color=green)](https://mvnrepository.com/artifact/com.google.android.filament/filament-android-debug)  | `filament-android` 的调试版本。 |
| [![gltfio-android](https://img.shields.io/maven-central/v/com.google.android.filament/gltfio-android?label=gltfio-android&color=green)](https://mvnrepository.com/artifact/com.google.android.filament/gltfio-android) | 面向 Filament 的 glTF 2.0 加载器，依赖于 `filament-android`。 |
| [![filament-utils-android](https://img.shields.io/maven-central/v/com.google.android.filament/filament-utils-android?label=filament-utils-android&color=green)](https://mvnrepository.com/artifact/com.google.android.filament/filament-utils-android) | KTX 加载、Kotlin 数学库与相机工具，依赖于 `gltfio-android`。 |
| [![filamat-android](https://img.shields.io/maven-central/v/com.google.android.filament/filamat-android?label=filamat-android&color=green)](https://mvnrepository.com/artifact/com.google.android.filament/filamat-android) | 运行时材质构建器/编译器。该库体积较大，但包含完整的着色器编译器/验证器/优化器，并同时支持 OpenGL 和 Vulkan。 |

### iOS

iOS 项目可以使用 CocoaPods 安装最新发布版本：

```shell
pod 'Filament', '~> 1.82.0'
```

## 文档

- [Filament](https://google.github.io/filament/Filament.html)：深入讲解实时基于物理的渲染、
  Filament 的图形能力与具体实现。本文档阐释了我们在大多数设计决策背后的数学原理与推理过程，
  也是图形程序员入门 PBR 的良好读物。
- [Materials](https://google.github.io/filament/Materials.html)：材质系统的完整参考文档。
  本文档介绍了我们的各种材质模型、如何使用材质编译器 `matc`，以及如何编写自定义材质。
- [Material Properties](https://google.github.io/filament/notes/material_properties.html)：
  标准材质模型的参数速查表。

## 示例

![夜景](https://raw.githubusercontent.com/google/filament/main/docs/images/samples/example_bistro1.jpg)
![夜景](https://raw.githubusercontent.com/google/filament/main/docs/images/samples/example_bistro2.jpg)
![材质](https://raw.githubusercontent.com/google/filament/main/docs/images/samples/example_materials1.jpg)
![材质](https://raw.githubusercontent.com/google/filament/main/docs/images/samples/example_materials2.jpg)
![头盔](https://raw.githubusercontent.com/google/filament/main/docs/images/samples/example_helmet.jpg)
![屏幕空间折射](https://raw.githubusercontent.com/google/filament/main/docs/images/samples/example_ssr.jpg)

## 特性

### API

- 面向 Android、iOS、Linux、macOS 和 Windows 的原生 C++ API
- 面向 Android 的 Java/JNI API
- JavaScript API

### 后端

- 面向 Linux、macOS 和 Windows 的 OpenGL 4.1+
- 面向 Android 和 iOS 的 OpenGL ES 3.0+
- 面向 macOS 和 iOS 的 Metal
- 面向 Android、Linux、macOS 和 Windows 的 Vulkan 1.0
- 面向 Android、Linux、macOS 和 Windows 的 WebGPU
- 面向所有支持该标准的浏览器的 WebGL 2.0

### 渲染

- 聚类前向渲染器（Clustered forward renderer）
- Cook-Torrance 微表面高光 BRDF
- Lambert 漫反射 BRDF
- 自定义光照/表面着色
- HDR/线性光照
- 金属度工作流（Metallic workflow）
- 清漆层（Clear coat）
- 逆反射（Retroreflection）
- 各向异性光照
- 近似半透明（次表面）材质
- 漫透射（Diffuse transmission）
- 布料/织物/绒光（Sheen）着色
- 法线贴图与环境光遮蔽贴图
- 基于图像的光照（IBL）
- 基于物理的相机（快门速度、感光度与光圈）
- 物理光照单位
- 点光源、聚光灯与平行光
- 高光抗锯齿
- 点光源、聚光灯与平行光阴影
- 级联阴影（Cascaded shadows）
- EVSM、PCSS、DPCF 或 PCF 阴影
- 彩色半影
- 透明阴影
- 接触阴影
- 屏幕空间环境光遮蔽（SSAO）
- 屏幕空间反射（SSR）
- 屏幕空间折射
- 全局雾效
- 动态分辨率（支持 AMD FidelityFX FSR）

### 后处理

- HDR 泛光（Bloom）
- 景深散景（Depth of field bokeh）
- 多种色调映射器：GT7、PBR Neutral、AgX、通用（可自定义）、ACES、Filmic 等
- 色彩与色调管理：亮度缩放、色域映射
- 颜色分级：曝光、暗适应、白平衡、通道混合器、
  阴影/中间调/高光、ASC CDL、对比度、饱和度等
- TAA、FXAA、MSAA
- 屏幕空间镜头光晕

### glTF 2.0

**编码格式（Encodings）**
  - [x] 内嵌（Embeded）
  - [x] 二进制（Binary）

**图元类型（Primitive Types）**
  - [x] 点（Points）
  - [x] 线段（Lines）
  - [ ] 线环（Line Loop）
  - [x] 线条带（Line Strip）
  - [x] 三角形（Triangles）
  - [x] 三角形条带（Triangle Strip）
  - [ ] 三角扇（Triangle Fan）

**动画（Animation）**
  - [x] 变换动画
  - [x] 线性插值
  - [x] 变形目标动画（Morph animation）
    - [x] 稀疏访问器（Sparse accessor）
  - [x] 蒙皮动画
  - [x] 关节动画

**扩展（Extensions）**
  - [x] KHR_draco_mesh_compression
  - [x] KHR_lights_punctual
  - [x] KHR_materials_anisotropy
  - [x] KHR_materials_clearcoat
  - [x] KHR_materials_diffuse_transmission
  - [x] KHR_materials_dispersion
  - [x] KHR_materials_emissive_strength
  - [x] KHR_materials_ior
  - [x] KHR_materials_iridescence
  - [x] KHR_materials_pbrSpecularGlossiness
  - [x] KHR_materials_retroreflection
  - [x] KHR_materials_sheen
  - [x] KHR_materials_specular
  - [x] KHR_materials_transmission
  - [x] KHR_materials_unlit
  - [x] KHR_materials_variants
  - [x] KHR_materials_volume
  - [x] KHR_mesh_quantization
  - [x] KHR_texture_basisu
  - [x] KHR_texture_transform
  - [x] EXT_meshopt_compression

## 使用 Filament 渲染

### 原生 Linux、macOS 和 Windows

你必须先创建一个 `Engine`、一个 `Renderer` 和一个 `SwapChain`。`SwapChain` 由原生窗口句柄创建
（例如在 macOS 上是 `NSView`，在 Windows 上是 `HWND`）：

```c++
Engine* engine = Engine::create();
SwapChain* swapChain = engine->createSwapChain(nativeWindow);
Renderer* renderer = engine->createRenderer();
```

接着要渲染一帧，你必须创建 `View`、`Scene` 和 `Camera`：

```c++
Camera* camera = engine->createCamera(EntityManager::get().create());
View* view = engine->createView();
Scene* scene = engine->createScene();

view->setCamera(camera);
view->setScene(scene);
```

将可渲染对象（Renderable）添加到场景中：

```c++
Entity renderable = EntityManager::get().create();
// build a quad
RenderableManager::Builder(1)
        .boundingBox({{ -1, -1, -1 }, { 1, 1, 1 }})
        .material(0, materialInstance)
        .geometry(0, RenderableManager::PrimitiveType::TRIANGLES, vertexBuffer, indexBuffer, 0, 6)
        .culling(false)
        .build(*engine, renderable);
scene->addEntity(renderable);
```

材质实例（Material instance）从材质（Material）获取，而材质本身由 `matc` 生成的二进制数据包加载而来：

```c++
Material* material = Material::Builder()
        .package((void*) BAKED_MATERIAL_PACKAGE, sizeof(BAKED_MATERIAL_PACKAGE))
        .build(*engine);
MaterialInstance* materialInstance = material->createInstance();
```

要了解更多关于材质和 `matc` 的信息，请参阅
[材质文档](https://google.github.io/filament/Materials.html)。

要执行渲染，只需将 `View` 传给 `Renderer`：

```c++
// beginFrame() returns false if we need to skip a frame
if (renderer->beginFrame(swapChain)) {
    // for each View
    renderer->render(view);
    renderer->endFrame();
}
```

如需 Linux、macOS 和 Windows 上完整的 Filament 应用程序示例，请查看 `samples/` 目录下的源文件。
这些示例都基于 `libs/filamentapp/` 构建，该库包含了使用 SDL2 创建原生窗口以及初始化 Filament
引擎、渲染器和视图的代码。

有关如何为基于图像的光照准备环境贴图的更多信息，请参阅
[BUILDING.md](https://github.com/google/filament/blob/main/BUILDING.md#running-the-native-samples)。

### Android

有关如何在 Android 上使用 Filament 的示例，请参阅 `android/samples`。

你必须始终先调用 `Filament.init()` 来初始化 Filament。

在 Android 上使用 Filament 渲染与使用原生代码渲染类似（各语言间的 API 大体相同）。你可以通过将
`Surface` 传给 `createSwapChain` 方法来渲染到 `Surface` 中。这允许你渲染到 `SurfaceTexture`、
`TextureView` 或 `SurfaceView`。为了简化操作，我们在 `com.google.android.filament.android`
包中提供了一个 Android 专用 API，名为 `UiHelper`。你只需在该辅助类上设置渲染回调，并将你的
`SurfaceView` 或 `TextureView` 附加到它上面即可。你仍然需要在 `onNativeWindowChanged()`
回调中自行负责创建交换链（swap chain）。

### iOS

Filament 支持 iOS 11.0 及以上版本。有关在 iOS 上使用 Filament 的示例，请参阅 `ios/samples`。

iOS 上的 Filament 与使用 C++ 的原生渲染大体相同。将一个 `CAEAGLLayer` 或 `CAMetalLayer`
传给 `createSwapChain` 方法即可。iOS 版 Filament 同时支持 Metal（首选）和 OpenGL ES。

## 资源

入门时，你可以分别使用 `third_party/textures` 和 `third_party/environments` 中的贴图与环境贴图。
这些资源采用 CC0 许可协议。请参阅它们各自对应的 `URL.txt` 文件以了解原作者的更多信息。

环境贴图必须使用 [`cmgen`](https://github.com/google/filament/blob/main/BUILDING.md#running-the-native-samples)
进行预处理，或者使用 `libiblprefilter` 库进行处理。

## 如何参与贡献

请阅读并遵循 [CONTRIBUTING.md](https://github.com/google/filament/blob/main/CONTRIBUTING.md) 中的步骤。
请确保你熟悉 [代码风格规范](https://github.com/google/filament/blob/main/CODE_STYLE.md)。
如需报告安全漏洞，请查阅我们的 [安全策略](https://github.com/google/filament/blob/main/SECURITY.md)。

## 目录结构

本仓库不仅包含 Filament 核心引擎，还包含其配套的支持库和工具。

- `android`:                  Android 库与项目
  - `filamat-android`:        面向 Android 的 Filament 材质生成库（AAR）
  - `filament-android`:       面向 Android 的 Filament 库（AAR）
  - `filament-utils-android`: 额外工具（KTX 加载器、数学类型等）
  - `gltfio-android`:         面向 Android 的 Filament glTF 加载库（AAR）
  - `samples`:                Android 专用的 Filament 示例
- `art`:                      各类美术资源的源文件（徽标、PDF 手册等）
- `assets`:                   供示例应用程序使用的 3D 资源
- `build`:                    CMake 构建脚本
- `docs`:                     文档
  - `math`:                   用于研究 BRDF、方程等的 Mathematica 笔记本
- `filament`:                 Filament 渲染引擎（最小依赖）
  - `backend`:                渲染后端/驱动（Vulkan、Metal、OpenGL/ES）
- `ide`:                      IDE 配置文件（CLion 等）
- `ios`:                      面向 iOS 的示例项目
- `libs`:                     库
  - `bluegl`:                 macOS、Linux 和 Windows 的 OpenGL 绑定
  - `bluevk`:                 macOS、Linux、Windows 和 Android 的 Vulkan 绑定
  - `camutils`:               相机操作工具
  - `filabridge`:             Filament 引擎与宿主机工具共享的库
  - `filaflat`:               用于材质的序列化/反序列化库
  - `filagui`:                [Dear ImGui](https://github.com/ocornut/imgui) 辅助库
  - `filamat`:                材质生成库
  - `filamentapp`:            用于构建示例应用的 SDL2 骨架
  - `filameshio`:             轻量级 filamesh 解析库（另见 `tools/filamesh`）
  - `geometry`:               网格相关工具
  - `gltfio`:                 glTF 2.0 加载器
  - `ibl`:                    IBL 生成工具
  - `image`:                  图像滤波与简单变换
  - `imageio`:                图像文件读取/写入（仅供内部使用）
  - `matdbg`:                 用于在运行时检查着色器的 DebugServer（仅限调试构建）
  - `math`:                   数学库
  - `mathio`:                 输出流的数学类型支持
  - `utils`:                  工具库（线程、内存、数据结构等）
  - `viewer`:                 glTF 查看器库（需要 gltfio）
- `samples`:                  桌面示例应用程序
- `shaders`:                  `filamat` 和 `matc` 使用的着色器
- `third_party`:              外部库和资源
  - `environments`:           CC0 许可的环境贴图，可与 `cmgen` 配合使用
  - `models`:                 采用宽松许可协议的模型
  - `textures`:               CC0 许可的贴图
- `tools`:                    宿主机工具
  - `cmgen`:                  基于图像的光照资源生成器
  - `filamesh`:               网格转换器
  - `glslminifier`:           压缩 GLSL 源代码
  - `matc`:                   材质编译器
  - `matedit`:                已编译材质的材质编辑器
  - `matinfo`:                显示使用 `matc` 编译的材质的信息
  - `mipgen`:                 从源图像生成一系列 mipmap 层级
  - `normal-blending`:        混合法线贴图的工具
  - `resgen`:                 将二进制数据聚合成可嵌入的资源
  - `roughness-prefilter`:    根据法线贴图预滤波粗糙度贴图以减少锯齿
  - `specular-color`:         根据光谱数据计算导体的高光颜色
- `web`:                      JavaScript 绑定、文档与示例

## 许可证

请参见 [LICENSE](https://github.com/google/filament/blob/main/LICENSE)。

## 免责声明

这不是一款由 Google 官方支持的产品。
