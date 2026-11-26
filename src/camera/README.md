# Member B：影视双机位与焦段系统

按用户提供的《新细化分工》与 [`docs/改动记录/PATCHES.md`](../../docs/改动记录/PATCHES.md) 实现。B 负责导演/摄影机双机位、35/50/85mm 和可拖拽对焦平面；清理默认场景及物体操作锁定归 A，多镜头 shots[] 归 C，灯光/阴影/四宫格归 D。本次不代做这些模块。

## 使用

- 顶部“一键切换”按钮在导演自由视角和摄影机机位之间切换。两台相机有独立位置、朝向和 OrbitControls，来回切换不会复制或覆盖另一台机位。
- 焦距下拉作用于摄影机机位，不改变导演视角。垂直 FOV 使用全画幅 36mm 宽、16:9 裁切得到的 20.25mm 传感器高度：`vFOV = 2 * atan(20.25 / (2 * f))`。35/50/85mm 约为 32.27°/22.90°/13.59°。
- 导演视角中显示蓝色半透明对焦平面。按住 **Alt + 左键**在平面上上下拖拽，沿摄影机光轴调整距离；普通左键仍交给 A 的物体交互。也可在距离输入框精确输入米数，或关闭可见性。
- 拖拽期间暂停当前 OrbitControls，松手、取消、失焦、切视角和释放模块时恢复原 enabled 值。对焦距离限制在摄影机近远裁剪范围内。
- 对焦平面只是距离可视化，不产生散景；摄影机视角与所有导出通道隐藏它。导出始终使用摄影机机位，与导演视角位置及窗口大小无关。

## 给 A / C / D 的接口

`Studio` 保留既有 `camera`，它始终代表保存、时间轴与导出的摄影机机位。新增：

| 接口 | 用途 |
| --- | --- |
| `studio.cameraRig.directorCamera` | 导演自由相机 |
| `studio.activeCamera` | 当前显示与拾取相机；摄影机视角返回匹配画框的预览投影相机 |
| `studio.orbit` | 当前视角的轨道控制器；已有物体操作继续通过它禁用/恢复相机 |
| `studio.setCameraView('director' / 'shot')` | 结束当前操作，切换控制器并更新渲染、AO、轮廓和 TransformControls 的相机 |
| `studio.setFocalLength(35 / 50 / 85)` | 按公式更换焦距，清除旧 `camera.fov` 动画轨，防止播放时覆盖手选焦距 |
| `studio.setFocusDistance(metres)` | 调整可视化对焦距离 |
| `studio.cameraRig.focusVisible` + `updateHelpers()` | 控制编辑辅助平面可见性 |
| `studio.cameraRig.exportCamera(aspect)` | 获取独立导出相机副本 |
| `studio.cameraRig.helper` | 编辑辅助对象组，通道渲染必须隐藏并恢复；不可计入物体几何范围 |

当前物体拾取、TransformControls 与后处理统一使用 `activeCamera`。导演相机不套用摄影机画框的 FOV；机位预览使用单独 `shotViewCamera` 匹配画框，避免把显示用的 FOV 改动写入导出机位。A 后续调整拖拽时必须延续这一接口，不应硬编码 `studio.camera` 来发射视口射线。

保留 `Studio.entries`、已有选择、模型、姿势、时间轴、导出和灯光代码。没有将旧 `src/stage/` 控制器重复挂到画布，因此主工程只有原有一套物体 TransformControls。所有模块共用 npm 锁定的 Three.js 0.186.1。

JSON 的既有 `camera` 字段与相机时间轴仍表示摄影机机位，兼容旧项目文件；导演观察位置、对焦辅助距离/开关是当前编辑会话状态，不写入旧 JSON 格式。本次没有引入 C 的 shots[] 数据结构。

## 验证

- `npm run build`：TypeScript + Vite。
- `npm test`：57 项 Vitest（含 22 项新相机/对焦测试）+ 26 项原 stage 测试，总计 83 项。
- `npm run test:camera`：只运行新相机/对焦测试。
- 启动 `npm run dev -- --host 127.0.0.1 --port 5179` 后，在另一终端执行 `URL=http://127.0.0.1:5179 npm run verify:member-b`（Git Bash）。默认用系统 Edge 无头验证；其他 Chromium 浏览器可通过 `CHROME` 指定可执行文件。

浏览器脚本会创建自己专属的系统临时输出目录保存截图，报告路径；不会接触其他项目资料。不调用 AI 供应商、不需要 API Key。检查双机位隔离、全部焦距、导出像素一致、对焦拖动、控制器恢复、两种视角拾取与浏览器异常。

仍需团队在 A 后续清场后的场景上做一次回归，并对目标演示机器的原生显卡、鼠标和触控板进行人工手感检查；这些不影响当前已执行的自动浏览器验证结论。
