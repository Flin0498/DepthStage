# src/passes/

多通道渲染职责与多镜头序列导出模块。深度、法线与主光阴影的着色/离屏切换主要在 [`../studio.ts`](../studio.ts) 与 [`../exporters.ts`](../exporters.ts)；本目录存放多镜头管理 [`multiShot.ts`](multiShot.ts)。

## 通道口径

- **beauty**：锁定机位正常三点光着色。
- **depth**：按 [`../../docs/规范/导出约定.md`](../../docs/规范/导出约定.md) 输出视图空间线性深度，近白远黑，包围球自适应 `uNear`/`uFar`。
- **normal**：相机空间 NormalBAE 约定（`MeshNormalMaterial` 经 `onBeforeCompile` 翻转 R 通道 `0.5 - 0.5 * n.x`，保留骨骼蒙皮，中性蓝背景 `RGB (128, 128, 255)`）。
- **shadow**：白色 `MeshLambertMaterial`，仅保留 Key 主光并关闭 Fill/Rim，导出后完整恢复场景状态；禁止 `MeshBasicMaterial`。
- **edge**：继承自上游的边缘通道，仅随多镜头批量导出输出，不进入四宫格预览或 ControlNet。

所有通道共用锁定导出相机矩阵与导出端关闭 MSAA 的离屏渲染器。四宫格预览固定 640×360；下游对照用的 1:1（1024×1024）深度与法线图由导出面板输出。

## 职责归口

- Member A：通道校准（NormalBAE R 翻转、关闭 MSAA）与导出状态清理。
- Member C：`multiShot.ts` 多镜头序列 `shots[]` 管理与批量导出（`beauty / depth / normal / edge`）。
- Member D：主光阴影隔离通道与受控立方体四通道（`beauty / depth / normal / shadow`）对齐检查。
