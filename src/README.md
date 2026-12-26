# src/

DepthStage 浏览器端实现。按功能模块与通道职责组织，不按成员姓名拆目录。

入口为仓库根的 `index.html`。核心状态与渲染由本目录的扁平模块承担（`studio.ts`、`main.ts`、`exporters.ts`、`project.ts`、`history.ts` 等），增量独立子系统放在 `camera/`、`passes/`、`preview/` 下。原空壳目录 `src/studio/` 与未使用的 `src/stage/` 均已清理，职责归口到本文件。

| 职责 | 实际代码 | 对应分工与文档 |
|------|----------|----------------|
| 场景基线、NormalBAE 通道校准、XZ/Y 接地交互、五点向下止停、25 步快照历史 | `studio.ts`、`main.ts`、`history.ts`、`project.ts` | Member A |
| 独立导演/锁定双机位、35/50/85 mm 焦段、Alt 可拖对焦平面 | `camera/CinematicCameraRig.ts`、`camera/FocusPlaneDrag.ts` | Member B（[`camera/README.md`](camera/README.md)） |
| 多镜头序列 `shots[]` 管理与批量四通道导出（beauty/depth/normal/edge） | `passes/multiShot.ts`、`exporters.ts` | Member C（[`passes/README.md`](passes/README.md)） |
| Key/Fill/Rim 三点布光、白模 Lambert 主光阴影隔离、640×360 四宫格预览 | `preview/memberD.ts`、`studio.ts`、`exporters.ts` | Member D（[`preview/README.md`](preview/README.md)） |
| 继承的云端单图接口与时间轴/姿势/边缘辅助 | `providers/`、`timeline.ts`、`poses.ts`、`ik.ts`、`edgePass.ts` | 上游保留（本实验未用云端单图生成） |

下游对照不在 `src/`，见 [`../experiments/README.md`](../experiments/README.md)。通道字段以 [`../docs/规范/导出约定.md`](../docs/规范/导出约定.md) 为准。

## 规则

| 类别 | 说明 |
|------|------|
| GitHub | 提交源码与各目录 README |
| gitignore | 不忽略本目录 |
| 只读 | 通道极性、法线空间与阴影材质以 `docs/规范/导出约定.md` 为准 |
| 可编辑 | 各模块实现；改完后需保证 `npm test`（80 项）与 `npm run build` 通过；不引入 React 或 WebGPU |
