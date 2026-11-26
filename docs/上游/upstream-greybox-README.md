> 本文件为上游 [greybox-previs-studio](https://github.com/stevenke1981/greybox-previs-studio) README 的保留副本（MIT）。配图与本文同目录。

# Greybox Previs Studio · 白模预演工作室

用 **three.js** 在浏览器里搭白模场景、摆人偶姿势、打关键帧运镜，导出静态图、ControlNet 用的深度/法线/边缘图、序列图和影片，再把这些素材送到图片/影片生成模型（xAI Grok Imagine、Runway、Luma、Kling、Replicate、fal.ai），变成写实影片。

**在线试用：** https://stevenke1981.github.io/greybox-previs-studio/

![UI](screenshot-ui.png)

| 白模 (beauty) | 深度 (depth) | 边缘 (edge) |
|---|---|---|
| ![](still-beauty.png) | ![](still-depth.png) | ![](still-edge.png) |

| 姿势模式 Pose mode | AI 生成面板 AI panel |
|---|---|
| ![](screenshot-pose.png) | ![](screenshot-ai.png) |

[English below](#english)

## 示例：闪身步（Sidestep dodge）

![闪身步](sidestep.gif)

[在线打开示例](https://stevenke1981.github.io/greybox-previs-studio/?example=sidestep)，或从工具栏的「示例场景」菜单选「闪身步」。

攻击者冲刺、出直拳。主角原本压低重心、举手护架，在最后一刻往右侧闪：先小幅下沉预备，左脚推地，右脚斜向跨出（约 6 格），躯干侧倾、头部离开拳线，左脚跟步，最后转 45° 回到护架；攻击者则扑空冲过头。镜头一开始是 3/4 中远景，闪身时快速推近，接着用时间重映射做 0.45 倍慢动作重播（高角度俯视），最后停格。

整段都用 App 自己的时间轴制作：脚步用新的两节骨 IK 钉在地板上（着地时脚踝每格最多滑动约 1.4 cm），慢动作重播用 `Timeline.retimeCopy`。要重新产生可执行 `node scripts/author-sidestep.mjs`（编舞在 `scripts/sidestep-choreo.js`），要输出影片可执行 `node scripts/export-sidestep.mjs`。

![contact sheet](sidestep-contact.png)

## 功能

- **场景**：灰白黏土材质的骨架人偶（three.js 示例的 Xbot，Mixamo 骨架），方块、圆柱、球、圆锥、地板、墙、楼梯、桌、椅；格线地面、柔和光源与阴影；屏幕空间轮廓线，另有可选的环境光遮蔽 (GTAO)。
- **摆姿势**：开「姿势模式」后点人偶身上的蓝点选骨骼，用旋转把手调整。内置 10 种姿势预设（站、A/T pose、走、跑、坐、蹲、指、欢呼、思考），也能播放模型内置的 idle / walk / run 等动作片段，速度可调。
- **时间轴**：物件位置/旋转/缩放、骨骼旋转、摄影机（位置/目标/FOV）都能打关键帧，可拖拽时间轴预览、播放，有 5 种缓动。运镜预设：推近、横移、环绕、升降、固定。
- **项目**：存成 JSON、读回 JSON（有格式验证）。
- **导出**
  - PNG 静态图：自定义分辨率（最大 4096），可透明背景。
  - 深度图、法线图、类 Canny 边缘图，可直接当 ControlNet 的引导图。
  - 序列图 ZIP（可多个通道同时输出，附 ffmpeg 指令）。
  - 影片：**WebM (VP9)**，浏览器支持 H.264 时也能输出 **MP4**。用 WebCodecs 逐格算图，时间戳固定，所以输出跟电脑快慢无关。没有 WebCodecs 的浏览器会改用 MediaRecorder 实时录制。不需要 ffmpeg.wasm。
- **AI 生成**：选服务、输入提示词与强度，把目前画面（白模/深度/边缘）、最后导出的影片或网址送出，之后自动轮询，完成后在面板中预览、下载。

## 快速开始

```bash
npm i
npm run dev          # http://localhost:5173
npm test             # vitest
npm run build        # 类型检查 + 打包到 dist/
```

操作：左键选取、右键平移、滚轮缩放；W/E/R 切换移动/旋转/缩放，空白键播放，K 对选取物件打关键帧，Delete 删除。窗口中的白框就是导出画面的范围。

## AI 服务设定

| 服务 | 状态 | 支持 | 输入 | 文件 |
|---|---|---|---|---|
| xAI Grok Imagine | 已实现 | 图片（generations / edits）、影片（image-to-video） | data URL 或网址 | [Images](https://docs.x.ai/developers/rest-api-reference/inference/images) · [Videos](https://docs.x.ai/developers/rest-api-reference/inference/videos) |
| Replicate | 已实现（通用） | 任何模型：`owner/name` 或版本 hash | data URL 或网址 | [HTTP API](https://replicate.com/docs/reference/http) |
| fal.ai | 已实现（通用，queue API） | 任何模型 ID | data URL 或网址 | [Queue](https://docs.fal.ai/model-apis/model-endpoints/queue) |
| Runway | 已实现 | Gen-4 image_to_video、gen4_aleph video_to_video | data URL 或网址 | [API](https://docs.dev.runwayml.com/api/) |
| Luma Dream Machine | 已实现 | Ray 2 影片、Photon 图片 | **只接受公开网址** | [Video](https://docs.lumalabs.ai/docs/video-generation) |
| Kling AI | 已实现 | image2video（v1 task API）、API key 或 AK/SK JWT | data URL（自动转 base64）或网址 | [Kling API](https://app.klingai.com/global/dev/document-api) |

> 这些 adapter 都是照官方文件写的，用模拟回应做了单元测试，**还没有用真的 API 密钥实际调用过**。各家模型参数变动很快，可以用「额外 JSON 参数」补字段或覆盖默认值（Replicate/fal 可用 `"$image"`、`"$video"` 代表输入素材）。

**密钥安全**：密钥默认只放在内存；勾选「记住」才会存进 localStorage（共用电脑不要勾）。repo 的 `.gitignore` 已排除 `.env`。

### CORS 与本机 Proxy

多数服务不允许浏览器直接调用，会被 CORS 挡下。这时改用附的零依赖 Node proxy，密钥放在服务器端的 `.env`，不会进到浏览器：

```bash
cp .env.example .env    # 填入要用的密钥
npm run proxy           # http://127.0.0.1:8787
```

然后在 AI 面板把「连接方式」切成「本机 Proxy」。Proxy 只转送到各服务白名单内的主机，并只允许 `PROXY_ALLOWED_ORIGINS` 列出的网页来源。在线 demo (GitHub Pages) 也能连你本机的 proxy。

## 项目结构

```
src/studio.ts        three.js 场景、人偶、选取、时间轴套用、导出算图
src/timeline.ts      纯函数关键帧/缓动/slerp（有单元测试）
src/shots.ts         运镜预设      src/poses.ts   姿势预设（以世界方向描述，跟骨架轴向无关）
src/exporters.ts     PNG / ZIP / WebM / MP4      src/edges.ts   边缘图
src/edgePass.ts      屏幕空间轮廓线
src/providers/       各家 AI adapter + 共用 runner（送出 → 轮询 → 取得结果）
server/proxy.mjs     选用的 CORS proxy
scripts/verify.mjs   Playwright 无头浏览器验证（算图、导出文件）
```

## 限制

- 人偶模型只有一种体型（Xbot），还没有手指骨骼控制和关节角度限制。IK 目前只开放给程序 API（`solveLimb`），UI 还不能直接拖拽手脚。
- 姿势模式中，有套用动作片段的人偶会先切回手动姿势。
- Luma 只接受公开图片网址，需要先把导出的图上传到别处。
- AI adapter 尚未用真实密钥测试。

## 授权

MIT © 2026 Ke Sheng Da。`public/models/Xbot.glb` 取自 three.js（MIT），原始角色由 Adobe Mixamo 制作，详见 [public/models/README.md](public/models/README.md)。

---

## English

**Greybox Previs Studio** is a browser previs tool built with three.js. Block out a scene with clay-grey mannequins and primitives, pose them, keyframe objects/bones/camera, export stills, ControlNet-style guidance passes, image sequences and video, then send them to image/video generation models to get photoreal footage.

**Live demo:** https://stevenke1981.github.io/greybox-previs-studio/

### Features
- Rigged clay mannequins (three.js Xbot, Mixamo skeleton), primitives (box, cylinder, sphere, cone, floor, wall, stairs, table, chair), grid, soft lights and shadows, screen-space ink outline, optional GTAO.
- Pose mode: click the blue joint dots and rotate bones with the gizmo; 10 pose presets; built-in clips (idle/walk/run/…) driven by timeline time.
- Keyframe timeline for object transforms, bone rotations and camera position/target/FOV with scrub/play and 5 easings; camera shot presets (push-in, dolly, orbit, crane, static).
- Save/load project JSON (validated).
- Export: PNG (custom size, optional transparent background), depth / normal / Canny-like edge passes, PNG sequence ZIP, **deterministic** WebM (VP9) and MP4 (H.264 when supported) via WebCodecs with fixed per-frame timestamps; MediaRecorder fallback. No ffmpeg.wasm needed.
- AI panel with a provider adapter interface: xAI Grok Imagine (image + video), Replicate (generic), fal.ai (generic queue), Runway Gen-4 (image→video, video→video), Luma Dream Machine (Ray 2 / Photon), Kling (image2video). Submit → poll → preview/download.

### Example: sidestep dodge (闪身步)
[Open it live](https://stevenke1981.github.io/greybox-previs-studio/?example=sidestep) or pick it from the Examples menu. An attacker charges in with a straight punch. The defender, in a low guard, dips, pushes off the left foot, steps diagonally out with the right foot (~6 frames), leans the torso and slips the head off-line, brings the trail foot after, and settles in guard turned 45° to the line while the attacker overshoots. The camera pushes in during the dodge, then a 0.45× slow-motion replay (time remap) runs from a high angle before ending on a hold. Everything is authored with the app's own keyframes, using the new two-bone IK (planted ankles slide at most ~1.4 cm per frame) and `Timeline.retimeCopy`. Regenerate it with `node scripts/author-sidestep.mjs` and render it with `node scripts/export-sidestep.mjs`.

### Quickstart
```bash
npm i && npm run dev
```
`npm test` runs vitest (timeline interpolation, project JSON round-trip, edge map, provider request builders with mocked `fetch`, proxy routing). `node scripts/verify.mjs` (after `npm run build && npx vite preview --port 4173`) renders the scene in headless Chromium and writes sample exports.

### Providers & keys
All adapters follow the public docs linked in the table above and are covered by mocked tests, but **none has been exercised against a live API yet**. Keys live in memory unless you tick “Remember” (localStorage). Because most APIs block browser CORS, run the bundled zero-dependency proxy (`cp .env.example .env && npm run proxy`) and switch the connection to “Local proxy”; keys then stay server-side. The proxy only forwards to each provider's allow-listed hosts and only accepts the origins in `PROXY_ALLOWED_ORIGINS`.

### Limitations
Single mannequin body type, no finger control or joint limits; IK is API-only (`Studio.solveLimb`), not yet draggable in the UI; Luma requires public image URLs; adapters are untested with real keys.

### License
MIT © 2026 Ke Sheng Da. `Xbot.glb` comes from the three.js repo (MIT); the character was originally made with Adobe Mixamo.
