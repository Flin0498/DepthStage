# PrevisPass-基于 Three.js 的漫剧分镜空间几何与三点布光预演生成器

CS440 计算机图形学课程项目。在浏览器里摆一个白棚，用同一机位导出四张对齐的图：颜色、线性深度、相机空间法线、主光阴影。下游只用深度和法线做一次分镜生成对照。

- 人读入口：本文件
- Agent 入口：[`AGENT.md`](AGENT.md)
- 方案：[`docs/PrevisPass_项目方案.md`](docs/PrevisPass_项目方案.md)
- 范围：[`docs/基线.md`](docs/基线.md)
- 通道约定：[`docs/导出约定.md`](docs/导出约定.md)
- 文档地图：[`docs/README.md`](docs/README.md)

## 仓库布局

| 目录 | 内容 |
|------|------|
| `docs/` | 基线、导出约定、参考项目、验收、课程原文 |
| `src/studio/` | 白棚、双机位、三点光 |
| `src/stage/` | 四种基本体、地面拖拽、绕 Y 旋转 |
| `src/passes/` | 深度、法线、阴影三个通道 |
| `src/preview/` | 四宫格预览与导出 |
| `experiments/` | ControlNet 对照的步骤和结果记录 |
| `assets/` | 首版不放模型；只留说明 |

首版不引入骨骼、时间轴、模型导入、WebGPU，也不把 [direct-light](https://github.com/oukeming64-tech/direct-light) 整仓拷进本仓库。对照关系见 [`docs/参考项目.md`](docs/参考项目.md)。

## 运行

源码尚未接入打包。约定栈是 Vite + Three.js，入口放在仓库根的 `index.html`。依赖安装后：

```bash
npm install
npm run dev
```

`node_modules/` 与 `dist/` 不提交。

## 成员角色

郭负责白棚与相机，李负责基本体与拖拽，张负责深度和法线，陶负责阴影与四宫格，刘负责下游对照与提案。不按姓名建目录。

`docs/导出约定.md` 里的极性、法线空间、阴影材质在组内确认后只读。`LICENSE` 只读。
