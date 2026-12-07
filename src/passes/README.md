# src/passes/

同一机位上的三张通道图。颜色图由正常渲染给出，不在这里重写着色。深度/法线/阴影实现目前主要在 [`../studio.ts`](../studio.ts) 与 [`../exporters.ts`](../exporters.ts)；本目录已有 [`multiShot.ts`](multiShot.ts)。本文件只规定通道职责。

## 范围

- 深度：按 [`../../docs/导出约定.md`](../../docs/导出约定.md) 做视图空间线性深度，近白远黑。
- 法线：相机空间，`(n * 0.5) + 0.5`。立方体三面未核对前，不宣称兼容 NormalBAE。
- 阴影：白色 `MeshLambertMaterial` 或 `MeshStandardMaterial`，只留主光和阴影贴图。禁止 `MeshBasicMaterial`。

三张图与颜色图分辨率相同，相机矩阵相同。四宫格预览是 640×360；约定的 1024×1024 由导出面板出，不在本目录改尺寸。

## 不做

GTAO、SSAO、WebGPU 多目标作为依赖、把 `gl_FragCoord.z` 直接写成灰度。

## 规则

| 类别 | 说明 |
|------|------|
| GitHub | 提交着色器、通道代码与本 README |
| 只读 | 约定里的极性、空间、材质 |
| 可编辑 | 通道实现（Member C 负责深度和法线，Member D 负责阴影隔离） |

离屏目标交给 `preview/` 去显示和下载。本目录不写页面布局。
