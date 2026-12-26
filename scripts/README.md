# scripts/

浏览器验收、回归检查与上游示例脚本。所有脚本保持原路径以兼容 `package.json`（如 `npm run verify:member-b`、`npm run verify:history`）。运行前需先启动本地服务（`npm run dev` 或 `npx vite preview`）。

## 1. 验收与回归脚本（本组新增）

| 脚本 | 用途 | 对应模块 |
|------|------|----------|
| `verify-history.mjs` | 真实浏览器逐步撤销/重做，验证坐姿 `Hips` 偏移、根节点高度及双机位/视角模式不被重置（`npm run verify:history`） | Member A |
| `verify-member-b.mjs` | 双机位、35/50/85 mm 焦段、Alt 拖对焦平面及跨视角字节级导出一致性检查（`npm run verify:member-b`） | Member B |
| `accept-member-b-final.mjs` | 有头浏览器端到端签收脚本，导出证据包到 `experiments/out/`（不入库） | Member B |
| `check-member-b-evidence.py` | 校验下载的 PNG/ZIP 证据包尺寸与 SHA-256（需本机 Pillow + NumPy） | Member B |
| `verify-member-d.mjs` | 三点布光、主光阴影隔离（辅光/轮廓光变更不改阴影图）、四宫格与 JSON 往返检查 | Member D |
| `verify-alignment.mjs` | 320×180 受控立方体四通道（beauty / depth / normal / shadow）前景剪影逐像素对齐检查 | Member D |

## 2. 上游示例与通用脚本（继承自 `greybox-previs-studio`）

| 脚本 | 用途 |
|------|------|
| `verify.mjs` | 无头浏览器渲染默认场景并测试静帧/通道/ZIP/视频导出 |
| `sidestep-choreo.js` | 闪身步（sidestep dodge）示例场景的动作与运镜编排脚本 |
| `author-sidestep.mjs` | 在构建后的页面里执行 `sidestep-choreo.js` 生成 `public/examples/sidestep.json` |
| `export-sidestep.mjs` | 将闪身步示例渲染为视频与拼图 |

> 所有脚本生成的临时输出（PNG / MP4 / ZIP / 报告 JSON）均不提交到 Git。
