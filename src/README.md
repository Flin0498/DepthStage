# src/

浏览器端实现。按通道和交互拆开，不按人拆。

入口是仓库根的 `index.html`。当前主体是本目录的扁平模块（`studio.ts`、`main.ts`、`exporters.ts`、`project.ts` 等）；`camera/` 已落地。`studio/`、`passes/`、`preview/` 里的 README 是模块职责说明，实现尚未全部迁入这些子目录。`stage/` 已删除，物体交互在 `studio.ts`。

| 职责 | 实际代码 | 说明文档 |
|------|----------|----------|
| 白棚、双机位、三点光、焦距 | `studio.ts`、`camera/` | [`studio/README.md`](studio/README.md)、[`camera/README.md`](camera/README.md) |
| 基本体与地面拖拽 | `studio.ts`、`main.ts` | 原 `stage/` 已并入 `studio.ts` |
| 线性深度、法线、阴影、多镜头 | `studio.ts`、`exporters.ts`、`passes/multiShot.ts` | [`passes/README.md`](passes/README.md) |
| 四宫格与三点光面板 | `preview/memberD.ts`、`exporters.ts` | [`preview/README.md`](preview/README.md) |

下游对照不在这里，见 [`../experiments/README.md`](../experiments/README.md)。跨目录改动以 [`../docs/导出约定.md`](../docs/导出约定.md) 为准。

## 规则

| 类别 | 说明 |
|------|------|
| GitHub | 提交源码与各目录 README |
| gitignore | 不忽略本目录 |
| 只读 | 无。约定在 `docs/导出约定.md` |
| 可编辑 | 各模块实现。不得把 React 或 WebGPU 引进来 |
