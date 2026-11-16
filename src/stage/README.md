# src/stage/

可以摆进棚里的物体，以及怎么挪它们。

> 新分工说明：2026-11-16 用户提供的新细则将物体交互划归 A，B 改为双机位、焦距和对焦平面。此目录保留此前独立模块与 26 项回归测试；当前主工程使用 `Studio` 原有物体控制器，没有再初始化第二套 stage 控制器。新版 B 接口见 `../camera/README.md`。

## 范围

- 四种几何：方块、球、圆柱、胶囊。一键添加，Delete 删除。
- 射线点选。
- 沿地面拖动。松手后把物体底面设回地面高度，不能只靠关掉 Y 轴把手。
- 选中后的旋转只改 `rotation.y`。
- 拖动期间禁用 `OrbitControls`，结束后恢复。

## 不做

骨骼、姿势、模型导入、父子层级编辑器、缩放把手。

## 规则

| 类别 | 说明 |
|------|------|
| GitHub | 提交源码与本 README |
| 只读 | 物体种类停在四种，除非 [`../../docs/基线.md`](../../docs/基线.md) 先改 |
| 可编辑 | 生成和拖拽（李） |

`TransformControls` 的用法对照 Three.js 官方示例。点选暂停轨道相机的做法可看 storyai 的交互，不拷它的场景。

## 模块入口与文件

- `index.js`：`createStageInteraction()`，统一管理拾取、拖拽、旋转和事件生命周期。
- `objects.js`：四种基本体工厂、底面贴地及自有资源释放。
- `tests/stage.test.mjs`：Node 内置测试，真实 Three.js 数学与控制器，模拟 DOM 事件。

运行依赖只有 `three`。此前在临时目录验证过 `three@0.187.0`；同步新主工程后，已统一使用锁文件的 `three@0.186.1` 并重跑全部 26 项测试。不要另装第二份 Three.js。模块使用 ES modules，不需要 React。

## 接入示例

以下变量全部由 Member A / 主工程提供，本模块不会创建摄影棚、相机、灯光、渲染器或动画循环：

```js
import { createStageInteraction } from './src/stage/index.js';

const stage = createStageInteraction({
  scene,
  camera: activeCamera,
  renderer,
  orbitControls,
  groundY: 0,
  onChange: () => requestRender(), // 主工程的重绘函数；连续渲染时可省略
});

const box = stage.addObject('Box', { x: 0, z: 0 });
stage.addObject('Sphere', { x: 2, z: 0 });
stage.addObject('Cylinder', { x: -2, z: 0 });
stage.addObject('Capsule', { x: 0, z: -2 });

// 主工程切换渲染相机时，同步调用：
stage.setCamera(nextCamera);
// 若切换为另一个 OrbitControls 实例，还需同步：
stage.setOrbitControls(nextOrbitControls);

// 页面/场景卸载：
stage.dispose();
```

`requestRender`、`activeCamera`、`nextCamera` 等只是宿主接口占位名，仓库目前没有 Member A 的实际导出接口。若沿用同一个 OrbitControls 实例，由 Member A 同步它的相机；`setCamera()` 只更新 stage 的 Raycaster 和 TransformControls，不修改外部控制器的相机。

| 接口 | 行为 |
|------|------|
| `addObject(type, { x = 0, z = 0 } = {})` | 类型大小写不敏感；返回新 Mesh，加入场景并选中；不支持其他类型 |
| `removeSelected()` | 删除并释放选中物体的 geometry/material；返回是否删除 |
| `clearSelection()` | 结束当前操作并隐藏旋转把手，不删除物体 |
| `setCamera(camera)` | 结束当前操作，保留选择，更新拾取与旋转使用的相机 |
| `setOrbitControls(controls)` | 结束当前操作、恢复旧控制器状态，再改用新控制器 |
| `selected` | 当前 Mesh，未选中时为 `null` |
| `objects` | 本模块物体列表的副本 |
| `helper` | TransformControls 的场景 helper；供宿主导出时临时隐藏 |
| `dispose()` | 结束操作、解除监听、移除 helper、删除并释放所有本模块物体；重复调用安全 |

`onChange({ selected, objects })` 用于重绘或同步 UI，可能在一次操作中多次调用，不应依赖调用次数或在回调内再次修改 stage。`dispose()` 后其他操作接口不可再使用。

## 交互与场景约束

- 左键点选本模块物体并拖拽；空白处左键清除选择，空白手势仍交给 OrbitControls。不会拾取 Member A 的地面、灯或其他 helper。
- 用当前相机的 Raycaster 与世界平面 `y = groundY` 求交，记录物体位置与首次交点的 XZ 差值；之后只改变 X/Z。每次移动、旋转和结束操作均按几何包围盒底部修正 Y。
- 选中后显示 Y 旋转环，隐藏 X/Z、屏幕旋转和自由旋转把手。旋转事件从四元数的前向向量提取实际水平 yaw，再重建纯 Y 旋转，避免 XYZ 欧拉角在超过 ±90° 时折返。yaw 归一化到 ±180° 范围（270° 与 -90° 朝向相同），不记录累计圈数；连续旋转的方向与朝向保持正确。
- 使用统一的 pointer capture 和捕获阶段监听，先于 OrbitControls 取得物体手势；右键与空白手势交给宿主。操作结束恢复 `enabled` 原值，不会把原本禁用的控制器擅自启用。
- 画布外松手、`pointercancel`、失去捕获、窗口失焦、删除、清除选择、切换相机和卸载都会结束操作并释放捕获。已发生的移动/旋转保留，不做撤销。
- Delete 快捷键只绑定渲染画布；点选/开始操作时画布取得焦点。输入框、工具栏等处按 Delete 不会删除物体。添加按钮创建物体后，如需使用键盘，可先让画布取得焦点。
- 宿主需使用完整画布 viewport；拾取使用画布 CSS 边界，不依赖设备像素比。当前不支持 scissor 分屏交互。
- 世界坐标 Y 向上，地面水平；`scene` 保持单位变换。物体由模块直接加入 scene，不应重新挂到变换过的父节点，不支持外部倾斜、缩放或共享其资源。
- 宿主仍负责 `renderer.render(scene, activeCamera)`、resize 和相机投影矩阵更新。使用 OrbitControls 阻尼时，宿主应仅在 `orbitControls.enabled` 为真时调用其 `update()`，防止操作期间继续推进残余相机运动。
- 未来灯光拖拽应与本模块协调手势所有权；本次没有实现灯光交互。导出时宿主应临时隐藏 `stage.helper` 并恢复可见性，避免旋转环进入通道图。

TransformControls 通过 `disconnect()` 解除自带 DOM 绑定，由本模块统一向公开的 `pointerHover/pointerDown/pointerMove/pointerUp` 方法传递归一化指针；不访问其下划线内部字段。这些方法最初按 0.187.0 源码核对，当前已用主工程的 0.186.1 真实控制器重新测试，团队换版本时需要重跑旋转测试。参考：[Three.js TransformControls 文档](https://threejs.org/docs/pages/TransformControls.html)及其链接的官方源码；没有拷贝第三方实现。

## 测试与待验收项

主工程安装好 `three` 后，可在仓库根用 Node 24 运行：

```bash
node --test src/stage/tests/stage.test.mjs
```

未搭工程时，可在 Git Bash 通过临时目录测试，不在仓库创建 package.json 或 node_modules：

```bash
stage_test_dir=$(mktemp -d /tmp/previspass-stage-test.XXXXXX)
npm install --prefix "$stage_test_dir" --ignore-scripts --no-audit --no-fund \
  --proxy=http://127.0.0.1:7897 three@0.186.1
npm --prefix "$stage_test_dir" pkg set type=module
cp -R src/stage "$stage_test_dir/stage"
node --test "$stage_test_dir/stage/tests/stage.test.mjs"
```

代理参数对应本机配置，其他机器按实际情况调整或移除。测试后应核对实际临时路径和内容，只清理该次测试生成的目录，不清理其他项目目录。

本次独立测试 26/26 通过，覆盖四种几何、非零地面高度、抓取偏移、释放时最终坐标、事件优先级、旋转约束、相机切换、中断和资源清理。新增旋转回归覆盖 89°、91°、120°、180°、270°、-170°、-91°、-120°、-180°，以及正反两个方向各 40 次、每次 23° 的连续更新（累计 ±920°），同时验证位置和底面高度不变。测试没有创建 WebGLRenderer，DOM 是模拟事件表面；不能据此宣称浏览器视觉验收通过。正式测试文件保留在 `tests/`。本次使用的临时目录已核对为测试专用，但自动审批审查阻止了删除操作，目录尚未清理。

以上独立模块最初交付时尚无工程入口。当时没有执行浏览器验收，也未修改 `docs/验收.md` 的状态。当前主工程已经接入新版 B 相机系统并执行构建及浏览器联调，详见 `../camera/README.md`；旧 stage 模块保留测试，未重复挂载到主工程的画布。物体约束、清场与灯光由最新分工的 A / D 继续负责。
