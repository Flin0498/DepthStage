# AGENT.md

项目名称：**DepthStage: Interactive 3D Staging for Aligned Depth, Normal, and Shadow Passes**（开发期原名 PrevisPass，GitHub 仓库为 `Flin0498/DepthStage`）。

给在本仓库工作的编码 Agent 使用，与根目录 `README.md` 并列。人看 `README.md`；Agent 先读本文件，再读 `docs/规范/导出约定.md` 与 `docs/README.md`，然后读将要改的子目录 `README.md`。

## 必读顺序

1. 本文件
2. `docs/README.md`（文档总地图）
3. `docs/规范/导出约定.md`（通道极性、法线空间、阴影材质）
4. `docs/规范/实际执行分工.csv`（Member A–E 实际职责与验收口径）
5. `docs/规范/参考项目.md`（开源边界）
6. 将要改的子目录 `README.md`

导出极性、法线空间和阴影材质以 `docs/规范/导出约定.md` 为准。通道名对外统一称 **beauty**（非 `color`）。

## 允许改 / 禁止改

| 路径 | Agent |
|------|--------|
| `src/**` | 可编辑。修改后必须跑 `npm test` 与 `npm run build` |
| `experiments/` | 可写步骤与书面记录。`experiments/out/` 与生成图不提交 |
| `docs/规范/导出约定.md` | 现行通道规范；修改极性、空间或材质时同步更新源码与测试 |
| `docs/上游/**` | 只读合规留底（MIT 许可证与上游原版文档/配图），不改动 |
| 根目录课程交付物（报告 PDF、提案 PDF、答辩 PPT/PDF、演示视频、评分/答辩顺序 PDF） | **只读且不入库**（已在 `.gitignore` 忽略），严禁移动或覆盖 |
| `LICENSE` | 只读 |
| `.gitignore` | 可编辑。`node_modules/`、`dist/`、实验输出与根目录交付大文件必须保持忽略 |

不要按成员姓名建目录，文档正文统一写 Member A–E（不写中文姓氏）。不要把课程 PPT、演示视频或 ComfyUI 整包提交到仓库。

## 实现与实验红线

- 开源基线为 `stevenke1981/greybox-previs-studio`（MIT），许可证原文保留在 `docs/上游/`。不克隆、不 subtree 引入 `direct-light`、`CozyClay`、`storyai-3d-director-desk`、`monoform-previs-studio`、`framepilot`。
- 技术栈停在 Vite + Three.js + TypeScript。不上 React、不上 WebGPU、不上 Tauri。
- 阴影通道禁止 `MeshBasicMaterial`；白模使用白色 `MeshLambertMaterial`，只保留 Key 主光并关闭 Fill/Rim。
- 深度通道使用视图空间线性深度（近白远黑，包围球自适应 `uNear`/`uFar`），禁止直接输出 `gl_FragCoord.z`。
- 法线通道为相机空间 NormalBAE 约定（R 通道翻转 `0.5 - 0.5 n_x`，背景中性蓝 `RGB (128, 128, 255)`），导出渲染器关闭 MSAA。
- 交互：XZ 纯水平平移、Y 轴五点向下射线止停、仅绕 Y 轴旋转；拖动 gizmo / 对焦平面 / 灯球时暂停轨道控制，松手恢复。
- 四宫格预览固定 640×360，仅作看齐检查；下游实验只喂导出面板 1:1（1024×1024）的 `depth.png` 与 `normal.png`。`beauty`、`shadow`、批量导出的 `edge` 均不送入 ControlNet。
- 不训练扩散模型，不把 ComfyUI 或模型权重放进仓库。

## 本机与验证

- 路径：`D:\Coding_Project\CS440\Project`
- Windows 上使用 Node 跑 Vite 与 Vitest（`npm test` 当前 80 项）。
- 验收状态见 `docs/规范/验收.md`；脚本清单见 `scripts/README.md`。

## Git

- 默认在当前分支工作。用户未明确要求时不要 `commit` / `push` / `--force`。
- 不要把 `.gitignore` 已忽略的文件用 `git add -f` 加进去。
- 不要改 `git config`。

## 对用户说话

遵循用户规则使用简体中文。未执行 `push` 前不得声称远程已有更新。
