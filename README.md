# PrevisPass-基于 Three.js 的漫剧分镜空间几何与三点布光预演生成器

CS440 计算机图形学课程项目。在浏览器里摆一个白棚，用同一机位导出四张对齐的图：颜色、线性深度、相机空间法线、主光阴影。下游只用深度和法线做一次分镜生成对照。

- 人读入口：本文件
- Agent 入口：[`AGENT.md`](AGENT.md)
- 方案：[`docs/PrevisPass_项目方案.md`](docs/PrevisPass_项目方案.md)
- 范围：[`docs/基线.md`](docs/基线.md)
- 通道约定：[`docs/导出约定.md`](docs/导出约定.md)
- 文档地图：[`docs/README.md`](docs/README.md)（课程正文在 `docs/`，改动记录 / 验收 / 上游副本分目录）

## 仓库布局

| 目录 | 内容 |
|------|------|
| `docs/` | 课程与提案正文；改动记录、验收记录、上游副本分目录，见 [`docs/README.md`](docs/README.md) |
| `src/` | 浏览器实现（`studio.ts`、`main.ts`、导出与通道） |
| `src/camera/` | 双机位、焦距、对焦平面 |
| `experiments/` | ControlNet 对照的步骤和结果记录 |
| `assets/` | 首版不放模型；只留说明 |

不引入 WebGPU，也不把 `direct-light` / `CozyClay` 整仓拷进本仓库。实际代码基线是 [greybox-previs-studio](https://github.com/stevenke1981/greybox-previs-studio)（MIT）。对照关系见 [`docs/参考项目.md`](docs/参考项目.md)，与基线文档的差异见下文。

## 运行

已接入打包：Vite + Three.js，入口是仓库根的 `index.html`。Node 需 20.19+（本机实测 v22.16）。

```bash
npm install
npm run dev      # http://localhost:5173
```

构建与测试：

```bash
npm run build    # tsc --noEmit + vite build
npm test         # 35 个单元测试（上游自带）
```

Member B 功能分支现已接入独立双机位、35/50/85mm 三档焦距及可拖拽对焦平面，接口与操作见 [`src/camera/README.md`](src/camera/README.md)。顶部按钮切换导演/机位，导演视角中按 Alt + 左键拖动蓝色对焦平面；导出始终取摄影机机位。`npm test` 在本分支执行 57 项 Vitest 与 26 项原 stage 回归；启动开发服务器后可运行 `npm run verify:member-b` 做浏览器联调验证。

`node_modules/` 与 `dist/` 不提交。

## 代码基线

`src/` 下的实现以 [greybox-previs-studio](https://github.com/stevenke1981/greybox-previs-studio)（MIT）为起点改造：

- 上游 README 与许可证：[`docs/上游/upstream-greybox-README.md`](docs/上游/upstream-greybox-README.md)、[`docs/上游/upstream-greybox-LICENSE`](docs/上游/upstream-greybox-LICENSE)（按 MIT 要求保留）
- 相对上游改了什么、为什么改：见 [`docs/改动记录/PATCHES.md`](docs/改动记录/PATCHES.md)

当前 `src/` 是上游的扁平模块（`main.ts`、`studio.ts`、`exporters.ts`、`project.ts` 等）。
`src/studio/`、`src/passes/`、`src/preview/` 里目前主要是职责说明；`src/stage/` 已删除。

## 与基线文档的已知差异

代码先行了一步，下面三点与 `docs/基线.md` / `docs/导出约定.md` 不一致，需在第 2 周前定稿：
定稿前不要在报告里写「已兼容 NormalBAE」。

1. **法线极性**：约定写 `(n * 0.5) + 0.5`；实现按 ControlNet 1.1 的 ScanNet 协议翻转了 R 通道
   （`r = 0.5 - 0.5 * n.x`），背景填 `(128,128,255)`。先用立方体三个可见面核对，再决定是否回写约定。
2. **骨骼与时间轴**：基线写「不引入」；当前代码来自上游，保留了时间轴与一键姿势，
   单关节编辑与骨骼读数已在界面上隐藏（`src/style.css` 末尾）。
3. **目录拆分**：尚未把扁平模块迁入 `studio / passes / preview`；`stage/` 已删除。

## 成员角色

郭负责白棚与相机，李负责基本体与拖拽，张负责深度和法线，陶负责阴影与四宫格，刘负责下游对照与提案。不按姓名建目录。

`docs/导出约定.md` 里的极性、法线空间、阴影材质在组内确认后只读。`LICENSE` 只读。四宫格预览 640×360 只供看图；F5 的 1024×1024 深度/法线从导出面板出，步骤见 [`experiments/README.md`](experiments/README.md)。
