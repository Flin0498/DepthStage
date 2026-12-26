# 版本演进与改动记录（CHANGELOG）

本文件按版本记录 DepthStage 相对上游 MIT 基线 [greybox-previs-studio](https://github.com/stevenke1981/greybox-previs-studio)（`ed4e0f3` 后 master，Three.js 0.186.1）的全部增量工作。

---

## v1.0 · 2026-12-20 · 结项定版（DepthStage）

- **项目命名与口径收口**：对外正式定名为 **DepthStage: Interactive 3D Staging for Aligned Depth, Normal, and Shadow Passes**；通道名称全线统一为 `beauty`（原偶混用 `color`），保留非通道场景的英式/通用写法（色温、片元色、描边）。
- **下游三机位跨镜头闭环（Member E）**：在仓库外 ComfyUI（SD 1.5 + ControlNet Depth + NormalBAE、锁定提示词、种子 `12345`、导出面板 1:1 `1024×1024`）完成 Baseline、Shot 2（`shot6uav0`）与 Shot 3（`shot77kd1`，高角度）三组对照并如实记录失败案例（见 [`../../experiments/F5-lock.md`](../../experiments/F5-lock.md)）。
- **完整回归**：整合后全部 **80 项 Vitest 单元测试**、10 项浏览器撤销/重做回归、14 项双机位/导出字节一致检查、灯光隔离检查与受控立方体四通道 0 mismatch 对齐检查均通过。
- **交付**：完成期末技术报告、答辩 Slides 与演示视频。

---

## v0.3 · 2026-11-28 ～ 2026-12-07 · 多镜头、三点布光与四宫格

### Member C · 多镜头序列管理与批量导出
- `src/passes/multiShot.ts`、`src/exporters.ts`、`src/main.ts`：新增命名镜头序列 `shots[]`（新增、切换、重命名、删除并随项目 JSON 序列化）。
- 切换镜头只恢复导出相机位姿，物体位置、骨骼姿势与灯光保持不变。
- 支持单选、多选与全选批量导出 PNG 静帧、分通道目录 ZIP 与 WebM/MP4 视频；批导出通道为 `beauty / depth / normal / edge`（保留上游 edge 通道，不含隔离 shadow）；导出后自动恢复原激活镜头。

### Member D · 三点布光、主光阴影隔离与四宫格预览（PR #1，`a81b6a2` → `0ed899e`）
- `src/studio.ts`、`src/preview/memberD.ts`、`src/exporters.ts`：引入 Key / Fill / Rim 三盏 SpotLight（默认强度 180 / 70 / 120，目标 `(0, 1, 0)`），面板与场景可拖灯球均支持位置、强度与色温控制；仅 Key 投射阴影（2048×2048，bias `-0.0005`）。
- **隔离主光阴影通道**：导出时临时切换为白色 `MeshLambertMaterial`、关闭 Fill 与 Rim 并隐藏编辑辅助体，渲染完成后通过清理块完整恢复场景状态。
- **四宫格预览**：页面底部固定 640×360 并排预览 `beauty / depth / normal / shadow`；下游 1024×1024 仍走右侧导出面板。
- 验收记录：[`../验收记录/Member-D-Acceptance-2026-11-28.md`](../验收记录/Member-D-Acceptance-2026-11-28.md)。

---

## v0.2 · 2026-11-16 ～ 2026-11-23 · 双机位、接地交互与撤销保真

### Member B · 双机位与光学取景
- `src/camera/CinematicCameraRig.ts`、`src/camera/FocusPlaneDrag.ts`：解耦 `directorCamera`（自由观察）与 `shotCamera`（构图与导出），各自独立 `OrbitControls`；导演视角显示摄影机机身与视锥线框，导出固定使用 `shotCamera` 且与编辑器当前视角无关（SHA-256 与逐字节校验一致）。
- **35 / 50 / 85 mm 焦段**：全画幅 36 mm 宽按 16:9 裁切得 \(h_{\text{sensor}} = 20.25\,\text{mm}\)，按 \(\theta_v = 2\arctan(h_{\text{sensor}}/(2f))\) 得 \(32.27^\circ / 22.90^\circ / 13.59^\circ\)。
- **蓝色对焦参考平面**：导演视角显示半透明平面（高度 \(2d\tan(\theta_v/2)\)），Alt + 左键沿光轴拖拽调整对焦距离（仅标距离、不做景深、导出时隐藏）；右键单击视口射线拾取聚焦。
- 验收记录：[`../验收记录/Member-B-Acceptance-2026-11-16.md`](../验收记录/Member-B-Acceptance-2026-11-16.md)。

### Member A · 接地交互与 25 步撤销/重做
- **约束交互（定版）**：平移支持三轴，X/Z 或 XZ 拖动保持纯水平不跳变；Y 轴向下拖动启用 **五点向下射线止停**（包围盒底面中心 + 四底角，起始高出上一帧底面 0.6 m，忽略高出 0.02 m 以上悬空遮挡，容差 \(10^{-4}\,\text{m}\)，地面 \(y=0\) 兜底），向上不受限；刚体旋转仅保留竖直 Y 轴；拖动 gizmo 期间暂停轨道控制、松手恢复。
- **25 条快照栈（`src/history.ts`）**：撤销栈与重做栈上限各 25 条（单支最多 24 步撤销），仅在离散操作边界提交快照；支持 Ctrl/Cmd+Z、Shift+Ctrl/Cmd+Z、Ctrl+Y。
- **还原保真修复**：项目快照补充 `hips` 局部偏移字段以保住坐姿人偶下蹲位移；撤销/重做后回写导演机位、锁定机位与当前视角模式，不被时间轴 `t=0` 关键帧拉回。
- **清理与中文化**：删除未引用的旧 `src/stage/` 死代码；界面统一简体中文（`src/i18n.ts`、`index.html`）。
- 合并前回归：69 项 Vitest + 10 项 `scripts/verify-history.mjs` 浏览器检查通过。

---

## v0.0 · 2026-11 · 通道校准基线（相对上游最小补丁）

- **NormalBAE 法线校准（`src/studio.ts`）**：基于 `MeshNormalMaterial` 通过 `onBeforeCompile` 仅替换片元输出行，将 R 通道翻转为 `0.5 - 0.5 * n.x`（保留蒙皮骨骼 `skinning`/`skinnormal` chunk），背景设为中性蓝 `RGB (128, 128, 255)`（`0x8080ff`）。
- **导出端关闭 MSAA**：`getExportRenderer()` 设为 `antialias: false`，深度/法线渲染关闭阴影贴图，避免边缘半值像素干扰 ControlNet；交互视口保留抗锯齿。
- **线性深度**：视空间正距离 \(z_v\) 按包围球自适应近远界映射到 \(1 - \mathrm{clamp}((z_v - u_n)/(u_f - u_n), 0, 1)\)，近白远黑。
- **交互裁剪与胶囊占位**：隐藏单关节骨骼开关（保留 10 个一键姿势预设与动作片段），新增总高 1.76 m 的胶囊占位体（`CapsuleGeometry(0.28, 1.2, 8, 24)`）。
