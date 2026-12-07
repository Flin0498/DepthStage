# v0.0 改动记录（相对上游 greybox-previs-studio）

- 上游仓库：https://github.com/stevenke1981/greybox-previs-studio
- 上游版本：`ed4e0f3` 之后的 master（package.json 0.1.0，three 0.186.1）
- 上游许可：MIT，见 `LICENSE`（**未修改**，保留原始版权声明）
- 本仓库定位：`v0.0-base`，仅做"让上游输出符合 ControlNet 约定 + 适合零基础交互"的最小改动，不含新功能。

> 报告里引用时建议写：*本项目以 greybox-previs-studio (MIT) 为基线，在其上完成了法线通道编码修复、
> 数据通道渲染参数调整、交互裁剪与占位体扩展，其余功能未改动。*

---

## 1. 法线通道：翻转 R 通道 + 背景改为中性蓝

- 文件：`src/studio.ts`
- 改动：
  - 新增 `makeNormalMaterial()`：基于官方 `MeshNormalMaterial`，用 `onBeforeCompile`
    只替换片元输出的那一行，把 R 通道改为 `0.5 - 0.5 * n.x`。
  - `private normalMat = makeNormalMaterial()`。
  - 数据通道的 `scene.background` / `clearColor`：法线图用 `0x8080ff`，深度图仍为黑色。
- 为什么：
  - ControlNet 1.1 的 normal 模型要求法线遵循 ScanNet 协议 —— 官方 README 原话是
    "blue is front, red is left, green is top"，即 `R = -x`；而 three.js 的视空间是
    `+x` 朝右，直接输出会得到左右镜像的法线。
  - 黑色背景在 BAE 约定下解码为 `(-1,-1,-1)`，相当于给背景注入了一层假几何；
    中性蓝 `(0.5,0.5,1.0)` 才是"平法线"。
- 注意：**不要**把 `MeshNormalMaterial` 换成自定义 `ShaderMaterial`。Xbot 是
  `SkinnedMesh`，自定义材质默认不带 `skinning` / `skinnormal` 那套 chunk，法线会停在
  绑定姿势。用 `onBeforeCompile` 才能同时拿到"翻 R"和"保留蒙皮"。

## 2. 数据通道关闭 MSAA

- 文件：`src/studio.ts`，`getExportRenderer()`
- 改动：`antialias: true` → `false`。
- 为什么：抗锯齿会把物体边缘混成半值像素，深度/法线是数据不是颜色，这些半值边缘会被
  ControlNet 读成"不存在的一层几何"，表现为边缘光晕。

## 3. 交互裁剪：隐藏单关节编辑，保留一键姿势

- 文件：`index.html`、`src/style.css`
- 改动：
  - 给"姿势模式"开关的 `<label>` 加 `id="poseModeRow"`，给骨骼读数行 `<p>` 加 `id="boneRow"`。
  - `style.css` 末尾隐藏 `#poseModeRow, #boneRow`。
  - `#poseBtns`（10 个一键姿势）与 `#pClip`（动作片段）**保留**。
- 为什么：隐藏的是"进入骨骼编辑模式 + 当前骨骼读数"，保留的是"一键换姿势"。
  这样视口里的 gizmo 永远作用于整个物体：点选 → 拖地板 → 绕 Y 转，符合零基础交互。
- 默认站姿：上游 `src/main.ts` 新增人偶时已经调用 `studio.applyPose(e, 'stand')`，
  即新建 Xbot 默认就是站立，不会停在 T-pose，此项无需改代码（已核对）。

## 4. 新增胶囊体占位

- 文件：`src/project.ts`、`src/studio.ts`、`index.html`、`src/i18n.ts`
- 改动：`ObjectType` 与 `PRIMITIVE_TYPES` 增加 `'capsule'`；`buildPrimitive()` 增加
  `CapsuleGeometry(0.28, 1.2, 8, 24)`（总高 1.76 m，脚贴地）；工具栏下拉加一项；i18n 加标签。
- 为什么：主角用 Xbot（有头肩轮廓，深度/法线对 AI 更友好），群演/路人用胶囊（便宜、
  不抢注意力）。二选一是错的，分工才对。

---

## 本版**没有**做的事（当时留给后面几周；部分已落地）

| 项 | 现状（2026-12-02） | 备注 |
| --- | --- | --- |
| 三点布光 + 色温 | 已合入：Key / Fill / Rim 三盏 SpotLight，面板可改高度、强度、色温 | PR #1，`a81b6a2`，2026-11-28 |
| 仅主光投射阴影 | 已合入：只有 Key `castShadow`；阴影通道关掉 Fill / Rim，白模 Lambert | 同上 |
| 双机位 | 已由 B 实现独立导演相机与摄影机机位 | `src/camera/README.md` |
| 35/50/85mm 焦段 | 已由 B 实现三档与对焦辅助平面 | `vFOV = 2·atan(20.25 / (2f))` |
| 多镜头序列 `shots[]` | 已有 `MultiShotManager` 与一键导出 | 一键全部通道是 beauty / depth / normal / edge，不含 shadow |
| 四宫格预览 | 已合入：beauty / depth / normal / shadow，640×360 | 下游 1024×1024 走导出面板，不要用预览下载 |

## Member D：三点布光、阴影隔离与四宫格（2026-11-28）

- 提交：`a81b6a2`，合入 `main` 为 PR #1（`0ed899e`）。
- 文件：`src/studio.ts`（三盏 SpotLight、阴影通道）、`src/preview/memberD.ts`（灯位面板与四宫格）、`src/exporters.ts`（`PassName` 含 `shadow`）、`src/main.ts`（`mountLighting`）。
- 四宫格预览固定 640×360，四张同分辨率、同一机位。约定默认 1024×1024 由导出面板出，不改预览尺寸。
- 多镜头一键导出仍是上游/成员 C 的 beauty / depth / normal / edge。F5 只要 depth 与 normal，人为点导出面板，不改这条按钮。
- 验收：[`../验收记录/Member-D-Acceptance-2026-11-28.md`](../验收记录/Member-D-Acceptance-2026-11-28.md)。

## 快速验证

```bash
npm i
npm run dev      # http://localhost:5173
npm run build    # 类型检查 + 打包
npm test         # 以当前提交的 Vitest 输出为准
```

## Member B 后续实现：双机位、焦距与对焦平面

本节记录功能分支上的新增工作，不表示已合并 main 或已打 v0.2 标签。

- `src/camera/`：独立相机系统、匹配电影画框的预览投影，以及可拖拽的可视化对焦平面。
- `src/studio.ts` / `src/main.ts` / `index.html`：接入一键视角切换、三档焦距、对焦距离与可见性控制；保留既有模型、选择、物体控制、时间轴、灯光和导出功能。
- 导出固定使用摄影机机位，所有原有通道均隐藏编辑辅助平面；导演视角的轨道操作不改动摄影机机位。
- 使用同一锁文件的 Three.js 0.186.1，不初始化旧 stage 的第二套物体控制器；现有 TransformControls、射线拾取和后处理统一切换 `activeCamera`。
- 验证与接口说明：`src/camera/README.md`。`npm test` 为 57 项 Vitest；浏览器验证使用 `npm run verify:member-b`。

## 2026-11-23 交互与体验补充

- **点哪聚焦哪**：视口内右键单击（含触控板双指轻点，屏蔽浏览器右键菜单）对场景做射线拾取，
  按摄影机光轴把聚焦距离移到命中点；导演视角与机位视角都可用。右键拖拽仍是平移，不会被误判成聚焦。
- **轴向锁定**：平移模式隐藏 Y 轴，并在 `objectChange` 中把 `position.y` 钳回 0（含 XY/YZ 平面把手）；
  旋转模式隐藏 X/Z 轴，只保留竖直 Y 轴。骨骼编辑不受此限制。
- **第二台相机可视化**：导演视角显示摄影机机位的 `CameraHelper` 视锥线框，切到机位视角自动隐藏，
  且不进入任何导出通道。
- **清理**：删除未被 import 的 `src/stage/` 死代码及其 26 项测试；`npm test` 回到单一 Vitest。
- **中文化**：界面文案统一为简体中文（`src/i18n.ts`、`index.html`、默认场景物件名），`lang` 改为 `zh-CN`。

## 2026-11-23 第二批：表面吸附、防穿模与相机实体

- **表面重力吸附**：平移仍在 XZ 平面，但不再硬设 `y = 0`。拖动时以物体中心为轴、从上方往下
  探测，取「可踏上的最高朝上支撑面」（地面、桌面、柜台、楼梯台阶），把 Box3 底面贴到该面；
  2.2m 内没有更低的可踏面时回落到地面。可跨越台阶上限 1.2m。
- **基础防穿模**：对邻居做 AABB 水平分离，沿最小平移量推到接触边界（不是按重叠长度推，
  否则宽物体套住薄墙时会留在墙里）。脚下踩着的支撑物、头顶上方的物体不参与推挤。
- **摄影机实体**：视锥顶点处加了一个半透明深灰机身 + 镜头筒（0.55 不透明度，不写深度），
  与视锥同显同隐，不进入任何导出通道。
- **提示语底衬**：`#cameraHint` 改为 `rgba(20,22,26,.62)` 圆角底衬，浅色墙体上也能读。

## 2026-11-23 第三批：撤销（Undo）

- **实现**：`src/history.ts` 维护一个有上限的字符串栈，每个条目就是一份
  `serializeProject(studio.toProject())` 快照；撤销 = 弹栈 + `studio.loadProject(parseProject(...))`，
  不依赖任何 diff 逻辑。
- **UI**：工具栏「打开 JSON」右侧新增「撤销」，无可撤销记录时 `disabled`（样式已有 `opacity:.45`）；
  不放重做，避免误触。
- **快捷键**：Cmd/Ctrl + Z；焦点在 `input / textarea / select / contenteditable` 内时不拦截，
  保留浏览器自带的文本撤销。
- **记录时机**：TransformControls `dragging-changed=false`（松手一次，不是每帧）、新增/复制/删除、
  姿势预设、动作片段/速度、属性面板位置/旋转/缩放/名称的 `change`。
- **上限**：25 条（可撤销 24 步）；相同快照不重复入栈。
- **边界**：新项目、打开 JSON、示例场景都会重置基线；撤销不清空 `cameraRig.view`，
  导演/机位视角保持原样。加载/撤销后统一刷新大纲、属性、时间轴与相机控件。

## 2026-11-23 第四批：撤销视角保护与吸附稳定性

- **撤销不再动导演视角**：`restoreProject` 先记录 `directorCamera.position` 与
  `directorOrbit.target`，`loadProject` 之后写回，并校验 `cameraRig.view` 未变；
  快照里只有物体与摄影机机位（shotCamera），观察角度属于会话状态。
- **吸附/防穿模不再打架**：
  - 垂直容差：`mine.min.y >= obstacle.max.y - 0.03` 时绝不水平推开（3cm 浮点容差）。
  - 站在家具上（支撑物非地面）时，只有明显更高的障碍（墙）参与推挤，
    矮于自身 +0.3m 的物件跳过——否则桌边坐着的人会把刚吸上桌的道具每帧推下去。
  - 结果：方块与人偶在桌面 0.77m 上滑动时 `y` 恒定，不再 60 次/秒上下跳。
- **拖拽性能**：松手前缓存一次世界 AABB（`captureDragBounds`），拖动中只做平移复用，
  不再每帧遍历人偶数十个蒙皮网格；射线探测起点改为脚底上方 1.25m。
  实测单次 `objectChange` 约 0.25–0.3ms。

## 2026-11-23 定版交互：X/Z 纯水平 + Y 轴截面止停

- **平移恢复三轴**：红/绿/蓝箭头齐全；旋转仍只留竖直 Y 轴。
- **X/Z 纯水平**：拖 X、Z 或 XZ 平面时完全不改 `y`，因此走过楼梯/柜台边缘不会再有
  视差频闪，也不再自动吸附。
- **Y 轴截面止停**：拖任何含 Y 的操作时，从脚底包围盒的中心 + 四个底角共 5 点向下探测，
  取「前一帧脚底高度以下」的最高支撑面（地面/桌面/柜台/台阶），若 `box.min.y` 低于它就把
  物体抬回表面；向上拖动不受限制；无支撑时以 0 为保底。
- **移除**：水平 AABB 推挤（`separateFromNeighbours`）与 XZ 自动吸附（`settleOnSupport`），
  避免自动吸附与防穿模互相拉扯。

## 2026-11-23 第九批：重做（Redo）

- `History` 改为撤销栈 + 重做栈双结构，两者都受 25 条上限约束；
  `commit` 新快照时清空重做栈，`undo` 把当前快照推入重做栈，`redo` 反向弹出。
- 工具栏「撤销」右侧新增「重做」，无记录时置灰；界面保持简体。
- 快捷键：Cmd/Ctrl+Z 撤销、Shift+Cmd/Ctrl+Z 重做、Windows 的 Ctrl+Y 重做；
  焦点在 `input / textarea / select / contenteditable` 内时不拦截。
- 重做与撤销共用 `restoreProject`，同样保留当前导演视角与视口模式。
- `tests/history.test.ts` 扩展到 10 项，覆盖重做往返、新操作清空重做、
  重复提交不清空重做、重做上限与重置。

## 2026-11-23 第十批：撤销/重做保真修复

- **坐姿人偶不再“站起来”**：根因不是吸附，而是姿势只序列化了骨骼四元数，`Hips` 骨骼的
  下蹲位移（`hipsDrop`，坐姿 -0.46m）从未写入快照。现在 `SceneObjectData` 增加可选 `hips`
  （局部坐标，含校验），`entryData` 导出、`addObject` 恢复，项目文件与历史快照因此都能还原坐姿。
- **撤销/重做不再重置相机**：`restoreProject` 在 `loadProject` 之后、`applyTime` 之后，
  回写当前 `shotCamera`（位置/朝向/OrbitControls target）与导演机位，只有当视角模式变化时才切换；
  时间轴相机关键帧先应用、再覆盖，避免被 t=0 的关键帧拉回初始机位。
- **回归测试**：
  - `tests/project.test.ts` 增加 `hips` 往返与非法值校验（共 69 项 Vitest）；
  - `scripts/verify-history.mjs`（`npm run verify:history`）在真实浏览器里逐步撤销/重做，
    断言坐姿 `Hips`、根节点 Y、导演机位、机位相机位置与视角模式全部保持不变（10 项检查）。
