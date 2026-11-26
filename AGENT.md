# AGENT.md

项目名称：PrevisPass-基于 Three.js 的漫剧分镜空间几何与三点布光预演生成器。短名 PrevisPass。对外标题用全称，不要另起名字。

给在本仓库工作的编码 Agent（Cursor 等）用，与根目录 `README.md` 并列。人看 README；Agent 先读本文件，再读 `docs/导出约定.md` 和 `docs/基线.md`，然后读将要改的子目录 README。文档地图是 `docs/README.md`：课程正文在 `docs/` 根目录，改动记录 / 验收记录 / 上游副本在对应子目录。

## 必读顺序

1. 本文件
2. `docs/基线.md`
3. `docs/导出约定.md`
4. `docs/参考项目.md`
5. `docs/README.md`
6. 将要改的那个子目录里的 `README.md`

导出极性、法线空间和阴影材质以 `docs/导出约定.md` 为准。约定与实现冲突时，改代码去符合约定。不得把「不做」清单里的功能加回来，除非用户明确要求改基线。

## 允许改 / 禁止改

| 路径 | Agent |
|------|--------|
| `src/**` | 可编辑。跨 `studio` / `stage` / `passes` / `preview` 时先看各目录 README 的职责 |
| `experiments/` | 可写步骤和记录。生成图默认不提交 |
| `assets/` | 首版不要加模型、贴图包、骨骼 |
| `docs/导出约定.md` | 默认只读。用户明确要求改极性或材质时才动，并在文内记一笔变更 |
| `docs/基线.md` | 可改措辞。不得把已否决的范围写回「要做」 |
| `docs/*.docx` `docs/*.pdf` | 只读 |
| `LICENSE` | 只读 |
| `.gitignore` | 可编辑。`node_modules/`、`dist/`、实验输出必须继续忽略 |

不要按成员姓名建目录。不要把课程 PPT、微信稿、ComfyUI 整包放进仓库。

## 实现红线

- 不克隆、不 subtree 引入 `direct-light`、`CozyClay`、`storyai-3d-director-desk`、`monoform-previs-studio`、`framepilot`。它们只作对照，见 `docs/参考项目.md`。
- 技术栈停在 Vite + Three.js。不上 React、不上 WebGPU、不上 Tauri。
- 阴影通道禁止 `MeshBasicMaterial`。白模用白色 `MeshLambertMaterial` 或 `MeshStandardMaterial`，只留主光及其阴影。
- 深度导出使用视图空间线性深度，近白远黑，拉伸区间写在约定里。禁止直接把 `gl_FragCoord.z` 当灰度。
- 法线是相机空间，`(n * 0.5) + 0.5`。未用立方体三个可见面核对之前，不要在界面或报告里写「已兼容 NormalBAE」。
- 拖拽结束时把物体底面锁回地面高度。只隐藏 TransformControls 的 Y 轴不够。
- 拖动物体时关掉轨道控制，结束后恢复。
- 下游实验只喂深度图和法线图。颜色图和阴影图不作为 ControlNet 条件。
- 不训练扩散模型，不把 ComfyUI 嵌进页面。

## 本机

- 路径：`D:\Coding_Project\CS440\Project`
- Windows 上用 Node 跑 Vite。本仓库没有 C/Make 主线。
- 进度与通过标准：`docs/验收.md`。

## Git

- 默认在当前分支工作。用户未要求时不要 `commit` / `push` / `--force`。
- 用户要求提交时，不要把 `.gitignore` 已忽略的文件用 `-f` 加进去。
- 不要改 `git config`。

## 对用户说话

用户规则要求简体中文。不要把「已完成」说成远程已有，除非已经 `push` 且远程能列出该路径。
