<div align="center">

# DepthStage

**同一锁定机位导出像素对齐的深度、法线与主光阴影通道，验证几何条件在多镜头生成中的约束效果。**

基于 Three.js 的浏览器白棚 3D 预演工作室（原开发名 PrevisPass）：摆站位、切双机位、调三点光，从同一摄影机机位导出 beauty、线性深度、相机空间法线与白模主光阴影，再将 1:1 深度图与法线图送入外部 ControlNet 工作流做跨镜头对照。

**简体中文** · [English](README.en.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Stack](https://img.shields.io/badge/Stack-Three.js%20%2B%20Vite-000000)
![Lang](https://img.shields.io/badge/Lang-TypeScript-3178C6)
![Downstream](https://img.shields.io/badge/Downstream-ControlNet%20SD1.5-8B5E3C)

[快速开始](#快速开始) · [操作流程](#操作流程) · [架构](#架构) · [技术栈](#技术栈) · [对照实验](#对照实验) · [测试](#测试)

</div>

## 项目介绍

只靠文本提示词时，扩散模型很容易把人物左右站位、前后遮挡与相机透视画漂。DepthStage 在浏览器里提供一个免安装白棚：支持接地拖拽与五点向下贴地、导演观察与锁定机位分离、三点布光（仅主光投射阴影）与多镜头序列管理，并从**同一个锁定机位**导出像素对齐的多通道图像。线性深度与相机空间法线送入外部 ControlNet；beauty 与主光阴影仅作检查通道，不作为扩散模型输入。

实现以 [greybox-previs-studio](https://github.com/stevenke1981/greybox-previs-studio)（MIT）为基线增量开发，不发明新的渲染方程，不训练扩散模型，也不在页面中加载模型权重或嵌入 ComfyUI。本仓库补齐 NormalBAE R 通道校准与导出端关 MSAA、接地交互与 25 步快照撤销/重做、双机位与 35/50/85 mm 焦段、多镜头批量导出、主光阴影隔离与四宫格预览，以及跨镜头锁定参数对照。

## 主要功能

| 能力 | 实现内容 |
| --- | --- |
| 接地摆拍 | 方块、球、圆柱、胶囊与人偶；XZ 纯水平移动、Y 轴五点向下射线止停防穿模、仅绕 Y 轴旋转、拖动时锁定轨道相机、25 条快照栈（24 步撤销/重做） |
| 双机位光学 | 导演视角自由观察，锁定机位专用于构图与导出；35 / 50 / 85 mm 焦段（\(h_{\text{sensor}} = 20.25\,\text{mm}\)）；Alt 拖蓝色对焦参考平面；切视角导出逐字节一致 |
| 多镜头导出 | `shots[]` 序列管理（新增/切换/重命名/删除），切换仅改机位不改场景与灯光；支持单镜头、多选与全选批量导出静帧/ZIP/视频 |
| 三点布光与阴影隔离 | Key / Fill / Rim 聚光灯，面板与场景灯球可调位置、强度、色温；仅 Key 投射阴影；白模 Lambert 主光阴影通道隔离辅光与轮廓光 |
| 四宫格预览 | 页面底部并排 640×360 预览 beauty / linear depth / camera-space normal / key-light shadow；对照用 1024×1024 走导出面板 |
| 下游跨镜头对照 | 锁定提示词与种子 12345，在基线、第二与第三（高角度）机位跑三组对照：仅提示词、仅深度、深度+法线，完整记录失败案例 |

> 四宫格「下载 PNG」为 640×360 预览尺寸，不要送进 ControlNet。多镜头批量导出输出 `beauty / depth / normal / edge`（不含 `shadow`）。下游对照统一使用右侧导出面板的 1:1（1024×1024）深度图与法线图。

## 技术栈

| 层级 | 技术 | 用途 |
| --- | --- | --- |
| 界面与场景 | TypeScript、Three.js 0.186、Vite | 白棚、交互、三点布光、双机位、多镜头 |
| 通道导出 | WebGL 离屏渲染（关闭 MSAA）、自定义深度/法线/阴影材质 | beauty、线性深度、NormalBAE 法线、白模主光阴影、边缘 |
| 预览 | HTML / CSS 四宫格 | 同机位四通道并排检查 |
| 打包测试 | Vite、Vitest、Playwright、ESLint | 开发服务器、80 项单元测试、浏览器回归检查 |
| 下游（仓库外） | ComfyUI、SD 1.5、ControlNet Depth / NormalBAE | 锁定参数跨镜头对照；本体与权重不进仓库 |

## 快速开始

### 1. 准备环境

需要 **Node.js 20.19+**（本机验证过 v22）。无需 C 编译器，无需将 ComfyUI 放入本仓库。

### 2. 获取源码并安装

```bash
git clone https://github.com/Flin0498/DepthStage.git
cd DepthStage
npm install
```

### 3. 启动工作室

```bash
npm run dev
```

打开 **http://localhost:5173/** 。顶部切换导演/机位视角；右侧 **导出** 面板选 **1:1** 导出 1024×1024 深度图与法线图。

构建、检查与测试：

```bash
npm run build    # tsc --noEmit + vite build
npm run lint
npm test         # 80 项 Vitest 单元测试
```

`node_modules/`、`dist/`、`experiments/out/` 中的生成图不提交。

## 操作流程

| 步骤 | 操作 | 结果 |
| --- | --- | --- |
| 1. 摆站位 | 工具栏「新增」加入人偶、胶囊或基本体，移动 (W) / 旋转 (E) | XZ 平移锁高度，Y 轴五点向下止停，拖拽时轨道相机暂停 |
| 2. 定机位 | 切换「导演视角 / 机位视角」，选 35 / 50 / 85 mm，可存进 `shots[]` | 导出固定走锁定机位，切视图不影响导出像素 |
| 3. 调三点光 | 右侧三点布光面板或拖拽场景灯球 | 仅 Key 投射阴影，Fill/Rim 不进入隔离阴影通道 |
| 4. 四通道看齐 | 页面底部「刷新四通道预览」 | 四张 640×360 同机位图（beauty / depth / normal / shadow） |
| 5. 导出条件图 | 「导出」→「1:1」→「深度图」「法线图」 | 1024×1024 的 `depth.png` 与 `normal.png` |
| 6. 下游对照 | 仓库外 ComfyUI，锁定提示词与种子 12345 | 比较仅提示词、仅深度、深度+法线的布局、遮挡与透视 |

下游步骤见 [`experiments/README.md`](experiments/README.md)。

## 架构

```mermaid
flowchart LR
    UI[浏览器白棚] --> Studio[Studio 状态控制器]
    Studio --> Cam[双机位 / shots[]]
    Studio --> Lights[Key Fill Rim]
    Cam --> Export[同机位离屏导出]
    Export --> Preview[四宫格预览 640×360]
    Export --> PNG["depth.png / normal.png 1024×1024"]
    PNG --> ComfyUI[ComfyUI 仓库外]
    ComfyUI --> G1[Prompt only]
    ComfyUI --> G2[Depth only]
    ComfyUI --> G3[Depth + NormalBAE]
```

- **交互与历史层**：点选、XZ 纯水平平移、Y 轴五点向下止停、纯 Y 轴旋转；25 条快照撤销/重做并保护坐姿 `Hips` 偏移与当前视角。
- **相机与多镜头层**：导演观察与机位导出分离；对焦平面仅标距离不做景深；`shots[]` 切换仅更新导出机位。
- **通道层**：视图空间线性深度（近白远黑）、NormalBAE 约定相机空间法线（翻 R 通道，中性蓝背景）、白模 Lambert 主光阴影（隔离 Fill/Rim）。
- **下游**：ControlNet 仅读深度与法线；beauty、shadow 与 batch 的 edge 均不送入条件链。

版本演进见 [`docs/改动记录/CHANGELOG.md`](docs/改动记录/CHANGELOG.md)，通道字段以 [`docs/规范/导出约定.md`](docs/规范/导出约定.md) 为准。

## 对照实验

在仓库外使用 ComfyUI（底模 SD 1.5、ControlNet Depth + NormalBAE、种子 `12345`、同一锁定提示词）对三个机位做对照。生成图留在本机 `experiments/out/`，不进 Git：

| 机位 | Depth only | Depth + Normal | 记录的失败与边界 |
| --- | --- | --- | --- |
| Baseline（基线） | 保留大致布局，墙面出现多余人脸，后胶囊变布帘 | 柜台、楼梯、胶囊与遮挡顺序保持 | 中央人偶假人脸；左下小块伪影；保留 3 人 |
| Shot 2（第二机位） | 圆柱胶囊被压成平板，墙面出现多余人物 | 桌、柜、柱、楼梯、胶囊与坐姿恢复 | 假人脸；保留 3 人 |
| Shot 3（高角度） | 右侧楼梯消失，后胶囊变暗镜，坐姿变站姿 | 楼梯、双胶囊与坐姿恢复 | 右侧人物站上桌面；提示词写 2 人但几何锁定保留 3 人 |

不通过改提示词掩盖失败；完整记录见 [`experiments/F5-lock.md`](experiments/F5-lock.md)。ComfyUI 本体、底模与 ControlNet 权重均保存在仓库外。

## 测试

```bash
npm test                 # 80 项 Vitest 单元测试
npm run verify:member-b  # 需先 npm run dev；双机位与焦段浏览器检查
npm run verify:history   # 撤销 / 重做与坐姿保真回归
```

更多验证脚本说明见 [`scripts/README.md`](scripts/README.md)。

## 项目结构

| 路径 | 职责 |
| --- | --- |
| `index.html`、`src/main.ts`、`src/studio.ts` | 页面入口、白棚场景、接地交互与通道渲染 |
| `src/camera/` | 双机位、35/50/85 mm 焦段、可拖对焦平面 |
| `src/exporters.ts`、`src/passes/` | 静帧/ZIP/视频导出与多镜头管理 `shots[]` |
| `src/preview/` | 三点布光面板与 640×360 四宫格预览 |
| `docs/` | 规范、架构图、改动记录、验收记录与上游 MIT 原文（见 [`docs/README.md`](docs/README.md)） |
| `experiments/` | 下游锁定协议与三机位对照记录（`out/` 已忽略） |
| `tests/`、`scripts/` | Vitest 单元测试与浏览器验证脚本（见 [`scripts/README.md`](scripts/README.md)） |

## 许可证

本项目采用 [MIT License](LICENSE)。上游 `greybox-previs-studio` 的许可证原文与说明保留在 [`docs/上游/`](docs/上游/)。版权归属及许可条款以仓库中的 `LICENSE` 原文为准。
