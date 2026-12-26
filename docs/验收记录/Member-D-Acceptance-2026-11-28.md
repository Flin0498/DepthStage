# Member D 验收记录

日期：2026-11-28。分支：`feature/member-d-lighting`，已合入 `main`（PR #1，`a81b6a2` → `0ed899e`）。

本记录对照仓库里的实现，不是另做一轮带截图的浏览器签收。Member D 的代码已在远程 `main`。

## 交验范围

| 验收 | 实现 | 结果 |
|------|------|------|
| P2 三盏灯可见，只有主光有阴影 | `studio.ts`：Key / Fill / Rim 三盏 SpotLight，仅 `i === 0` 时 `castShadow`；`preview/memberD.ts` 彩色灯球与面板 | 通过 |
| P3 四宫格四张图分辨率相同 | `memberD.ts` 四通道均 `renderPass(..., 640, 360, pass)`，beauty / depth / normal / shadow | 通过 |
| F1 胶囊轮廓在四张图上重合 | 四通道共用 `cameraRig.exportCamera`，同一 `w×h`；辅助物体（灯球、网格、gizmo）在导出时隐藏 | 通过 |
| F4 主光开关改阴影图，辅光开关不改 | 阴影通道只保留 `this.sun` 可见，Fill / Rim 关闭；白模 `MeshLambertMaterial`，不用 Basic | 通过 |

## 预览与导出（人为操作）

四宫格是预览，固定 640×360。[`导出约定.md`](../规范/导出约定.md) 默认 1024×1024。这两套尺寸不改代码对齐：看图用四宫格，下游用导出面板。

F5 不要做的两件事：

- 不要把四宫格「下载 PNG」送进 ComfyUI。
- 不要用多镜头「一键导出选中镜头的全部静态图」。那条通道是 beauty / depth / normal / edge，没有 shadow。

F5 要做：导出面板点「1:1」（1024×1024），再点「深度图」「法线图」。步骤写在 [`../../experiments/README.md`](../../experiments/README.md)。

## 结项状态补充（2026-12-20）

- 2026-11-28 合入后的后续回归中，受控立方体 320×180 四通道（beauty / depth / normal / shadow）前景剪影逐像素比对达到 **0 mismatch**；辅光/轮廓光强度提升至 450 与移位后阴影 PNG 仍逐字节一致。
- F2/F3 与全仓 F1–F5 终态汇总见 [`../规范/验收.md`](../规范/验收.md)；三机位下游对照见 [`../../experiments/F5-lock.md`](../../experiments/F5-lock.md)。
