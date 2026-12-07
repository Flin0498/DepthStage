# src/studio/

白棚和观看方式。实现目前主要在 [`../studio.ts`](../studio.ts) 与 [`../camera/`](../camera/README.md)，本文件只规定职责。

## 范围

- 地面和一块无缝背景。
- 导演视角与机位视角切换。
- 焦距三档：35、50、85，走 Three.js 的 `PerspectiveCamera.setFocalLength`。
- 主光、辅光、轮廓光：位置和强度。只有主光 `castShadow`。
- 一块可拖的对焦平面，只表示焦平面在哪，不做出散景。

## 不做

灯具库、柔光箱、多套影棚尺寸、顶视和侧视作为独立模式。色温已由 Member D 的灯位面板提供。

## 规则

| 类别 | 说明 |
|------|------|
| GitHub | 提交源码与本 README |
| 只读 | 无 |
| 可编辑 | 场景、相机、灯光（Member A） |

灯光物体的拾取和拖拽手势与 `stage/` 共用一套控制，拖动时暂停轨道相机。阴影图怎么隔离见 [`../passes/README.md`](../passes/README.md)。
