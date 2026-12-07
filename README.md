# PrevisPass · 预演通道

**同一机位导出对齐的深度与法线，检查生成是否保住站位。**

CS440 计算机图形学课程项目。在浏览器白棚里摆站位、调三点光，从同一摄影机机位导出颜色、线性深度、相机空间法线与主光阴影；下游只用深度和法线做 ControlNet 对照。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Stack](https://img.shields.io/badge/Stack-Three.js%20%2B%20Vite-000000)
![Lang](https://img.shields.io/badge/Lang-TypeScript-3178C6)
![Downstream](https://img.shields.io/badge/Downstream-ControlNet%20SD1.5-8B5E3C)

[快速开始](#快速开始) · [操作流程](#操作流程) · [架构](#架构) · [技术栈](#技术栈) · [实验](#实验) · [测试](#测试)

## 项目介绍

漫剧分镜若只靠一句提示词，人物左右和前后遮挡会漂。PrevisPass 在浏览器里搭一个白棚：地面拖拽基本体、导演/机位双视角、三点光里只有主光投影，再从**同一个机位**导出四张对齐的图。深度和法线交给已有的 ControlNet；颜色图和阴影图只用于检查通道，不送进那两个模型。

实现以 [greybox-previs-studio](https://github.com/stevenke1981/greybox-previs-studio)（MIT）为基线改造，不做新的渲染方程，不训练扩散模型，也不把 ComfyUI 嵌进页面。本组工作是贴地拖拽、主光阴影隔离、视图空间线性深度、相机空间法线，以及四宫格预览与下游三组对照。

## 主要功能

| 能力 | 实现内容 |
| --- | --- |
| 白棚摆拍 | 方块、球、圆柱、胶囊；点选、地面拖拽、松手贴地、只绕竖直轴旋转 |
| 双机位 | 导演视角自由观察，摄影机机位用于构图与导出；35 / 50 / 85 mm 焦段 |
| 三点布光 | Key / Fill / Rim；只有主光投射阴影；面板与场景灯球可调位置、强度、色温 |
| 四通道 | 同一机位颜色、线性深度（近白远黑）、相机空间法线、白模主光阴影 |
| 四宫格预览 | 页面底部并排 640×360，供看齐；约定尺寸 1024×1024 走导出面板 |
| 下游对照 | 三组同一提示词与种子：只有提示词、只有深度、深度加法线；只比较站位和遮挡 |

> 四宫格「下载 PNG」是预览尺寸，不要送进 ComfyUI。多镜头「一键导出全部通道」是 beauty / depth / normal / edge，不含 shadow，F5 不走那条。

## 技术栈

| 层级 | 技术 | 用途 |
| --- | --- | --- |
| 界面与场景 | TypeScript、Three.js 0.186、Vite | 白棚、交互、灯光、双机位 |
| 通道导出 | WebGL 离屏渲染、自定义深度/法线材质 | 线性深度、相机空间法线、白模阴影 |
| 预览 | HTML / CSS 四宫格 | 并排显示四张图 |
| 打包测试 | Vite、Vitest、TypeScript | 开发服务器、单元测试、类型检查 |
| 下游（仓库外） | ComfyUI、SD 1.5、ControlNet Depth / NormalBAE | 三组生成对照；本体与权重不进仓库 |

## 快速开始

### 1. 准备环境

需要 **Node.js 20.19+**（本机验证过 v22）。不需要 C 编译器，也不需要把 ComfyUI 放进本仓库。

### 2. 获取源码并安装

```bash
git clone https://github.com/Flin0498/PrevisPass.git
cd PrevisPass
npm install
```

### 3. 启动白棚

```bash
npm run dev
```

打开 **http://localhost:5173/** 。顶部切换导演/机位；**导出** 面板点 **1:1** 后导出 1024×1024 深度图与法线图。

构建与类型检查：

```bash
npm run build    # tsc --noEmit + vite build
npm test
```

`node_modules/`、`dist/`、`experiments/out/` 中的生成图不提交。

## 操作流程

| 步骤 | 操作 | 结果 |
| --- | --- | --- |
| 1. 摆站位 | 工具栏「新增」加入胶囊或基本体，移动 (W) 在地面拖拽 | 松手后贴地，相机不跟着转 |
| 2. 定机位 | 点「导演视角 → 机位视角」，选 35 / 50 / 85 mm | 导出固定走摄影机机位 |
| 3. 调主光 | 右侧三点布光面板或拖场景里的灯球 | 只有 Key 投影 |
| 4. 看齐 | 页面底部「刷新四通道预览」 | 四张 640×360 同机位图 |
| 5. 导出对照图 | 「导出」→「1:1」→「深度图」「法线图」 | 1024×1024 的 `depth.png` / `normal.png` |
| 6. 三组生成 | 仓库外 ComfyUI：无条件 / 只深度 / 深度+法线 | 只记录左右与遮挡是否保住 |

下游步骤与锁定提示词见 [`experiments/README.md`](experiments/README.md)、[`experiments/F5-lock.md`](experiments/F5-lock.md)。

## 架构

```mermaid
flowchart LR
    UI[浏览器白棚] --> Studio[场景与交互]
    Studio --> Cam[导演 / 机位]
    Studio --> Lights[Key Fill Rim]
    Cam --> Export[同一机位四通道]
    Export --> Preview[四宫格 640×360]
    Export --> PNG["depth.png / normal.png 1024"]
    PNG --> ComfyUI[ComfyUI 仓库外]
    ComfyUI --> G1[只有提示词]
    ComfyUI --> G2[只有深度]
    ComfyUI --> G3[深度加合法线]
```

- **交互层**：点选、地面拖拽、贴地、Y 轴旋转；拖动时关掉轨道相机。
- **相机层**：导演观察与机位导出分离；对焦平面只标距离，不做散景。
- **通道层**：深度为视图空间线性深度；法线为相机空间；阴影为白模 Lambert，只留主光。
- **下游**：ControlNet 只读深度和法线；颜色与阴影不作为条件。

相对上游改了什么见 [`docs/改动记录/PATCHES.md`](docs/改动记录/PATCHES.md)。范围以 [`docs/基线.md`](docs/基线.md) 为准，字段以 [`docs/导出约定.md`](docs/导出约定.md) 为准。

## 实验

期末对照 **F5** 已在本地跑完三组（同一提示词、种子 `12345`、底模 SD 1.5）。生成图只留本机 `experiments/out/`，不进 Git。书面结论在 [`experiments/F5-lock.md`](experiments/F5-lock.md)：

| 组 | 条件 | 左右 / 遮挡 |
| --- | --- | --- |
| 1 | 只有提示词 | 失败：对不上棚 |
| 2 | 线性深度 | 基本保住 |
| 3 | 深度 + 法线 | 保住 |

失败（墙上多余人像、胶囊被画成布帘、人脸像假人）写进记录，不把提示词改到「看起来像」为止。

ComfyUI 本体、SD 1.5 底模与 ControlNet 权重放在仓库外，例如本机 `ComfyUI/` 与课程目录并列，不要提交。

## 测试

```bash
npm test                 # Vitest
npm run verify:member-b  # 需先 npm run dev；双机位与焦段浏览器检查
npm run verify:history   # 撤销 / 重做保真
```

验收条目与状态见 [`docs/验收.md`](docs/验收.md)。通过只表示本地按约定看过。

## 项目结构

| 路径 | 职责 |
| --- | --- |
| `index.html`、`src/main.ts`、`src/studio.ts` | 页面入口、白棚与交互 |
| `src/camera/` | 双机位、焦距、对焦平面 |
| `src/exporters.ts` | 静帧 / 序列 / 视频与各通道 |
| `src/preview/` | 三点光面板与四宫格 |
| `src/passes/` | 通道职责说明与多镜头 |
| `docs/` | 方案、基线、导出约定、改动记录、验收 |
| `experiments/` | 下游步骤与 F5 书面记录；`out/` 已忽略 |
| `tests/`、`scripts/` | 单元测试与浏览器验证脚本 |

郭：白棚与相机；李：基本体与拖拽；张：深度与法线；陶：阴影与四宫格；刘：下游对照与提案。不按姓名建目录。

## 许可证

本项目采用 [MIT License](LICENSE)。上游 greybox-previs-studio 的许可证原文保留在 [`docs/上游/`](docs/上游/)。版权归属及许可条款以仓库中的 `LICENSE` 原文为准。
