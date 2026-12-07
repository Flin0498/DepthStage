# src/preview/

把四张已经渲染好的图给人看。实现在 [`memberD.ts`](memberD.ts)（`mountLighting`），通道渲染走 [`../exporters.ts`](../exporters.ts) 与 [`../studio.ts`](../studio.ts)。

## 范围

- HTML/CSS 四宫格，不用 WebGPU，不用额外调试库。
- 并排显示颜色、深度、法线、阴影，固定 640×360，四张同分辨率。
- 格子可下载 PNG，文件名遵循 [`../../docs/导出约定.md`](../../docs/导出约定.md)：`color.png`、`depth.png`、`normal.png`、`shadow.png`。这些是预览尺寸，不是约定的 1024×1024。
- 格子旁写上「近白远黑」和「相机空间法线」，避免下游看反。
- 下游 F5 不要用本目录的下载图。在导出面板选 1024×1024（「1:1」），只导出 depth 与 normal。

## 不做

分镜时间轴、多镜头缩略图墙、把图片上传到扩散服务。

## 规则

| 类别 | 说明 |
|------|------|
| GitHub | 提交页面代码与本 README |
| 只读 | 四张图的名称和顺序 |
| 可编辑 | 布局和下载（Member D） |

图像内容由 `passes/` 和正常渲染产生。本目录发现极性不对时，改 `passes/`，不在预览里用滤镜把图反相凑合。
