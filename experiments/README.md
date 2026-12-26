# experiments/

下游对照的步骤和书面记录。生成图放在本机 `out/`，该目录已被忽略。

## 范围

在一台机器上用 ComfyUI 或同等界面，加载：

- [control_v11f1p_sd15_depth](https://huggingface.co/lllyasviel/control_v11f1p_sd15_depth)
- [control_v11p_sd15_normalbae](https://huggingface.co/lllyasviel/control_v11p_sd15_normalbae)

三组，提示词保持同一句：

1. 只有提示词。
2. 只有 `depth.png`。
3. `depth.png` 加 `normal.png`。

只记录人物左右和前后遮挡有没有保住。失败和变形写下来，不把提示词调到「看起来像」为止。beauty 与主光阴影通道不喂给这两个模型。

## 导出（人为操作，不改代码）

Member D 的四宫格已在 `main`（2026-11-28）。预览是 640×360，只供看图。

F5 用的图这样出：

1. 右侧「导出」，分辨率点「1:1」（1024×1024）。
2. 分别点「深度图」「法线图」，得到 `depth.png` 与 `normal.png`。
3. 不要点四宫格上的「下载 PNG」（那是 640×360）。
4. 不要用「导出选中镜头的全部静态图」：那条是 beauty / depth / normal / edge，没有 shadow，也不是 F5 要的两张图。

记录里写导出时的 `main` commit。三组对照见 [`F5-lock.md`](F5-lock.md)（导出 commit `7cf94ef`）。

## 记录格式

每一组写：日期、导出时的 commit、提示词、权重名、种子、实际看到的站位、对应的本地文件名（不把文件加进 Git）。

## 规则

| 类别 | 说明 |
|------|------|
| GitHub | 只提交本 README 和以后追加的记录 markdown |
| gitignore | `out/` 与图片 |
| 只读 | 三组的定义 |
| 可编辑 | 记录（Member E） |

不把 ComfyUI 本体、模型权重放进本仓库。
