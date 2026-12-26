# src/preview/

三点布光控制面板与同机位四宫格预览条。实现在 [`memberD.ts`](memberD.ts)（`mountLighting`），通道渲染调用 [`../exporters.ts`](../exporters.ts) 与 [`../studio.ts`](../studio.ts)。

## 范围

- HTML/CSS 四宫格，不引入 WebGPU 或额外调试库。
- 并排显示 **beauty、linear depth、camera-space normal、key-light shadow** 四张同机位图，固定 **640×360**，用于实时看齐检查。
- 单元格支持下载 PNG（预览尺寸；代码内部原图下载文件名沿用 `color.png` 以兼容既有脚本，对外口径统一为 beauty 通道）。
- 面板与场景内可拖灯球支持调节 Key / Fill / Rim 的位置、强度与色温；仅 Key 投射阴影。
- **下游注意**：F5 对照实验不要使用本面板下载的 640×360 预览图；应在右侧导出面板选 1:1（1024×1024）分别导出 `depth.png` 与 `normal.png`。

## 规则

| 类别 | 说明 |
|------|------|
| GitHub | 提交页面代码与本 README |
| 约定参考 | [`../../docs/规范/导出约定.md`](../../docs/规范/导出约定.md) |
| 负责模块 | Member D（灯光控制、阴影隔离与四宫格预览） |
