# F5 锁定（不要改提示词和种子）

- 日期：2026-12-07（基线）及后续跨镜头扩展（Shot 2 / Shot 3）
- 导出用 commit：`7cf94ef`
- 提示词（全部机位与分组锁定同一句）：

```
two people standing in a photography studio, one person in the front left, one person behind on the right, full body, photorealistic
```

- 种子：`12345`
- 采样器配置：Euler、normal scheduler、20 steps、CFG 7.0、denoise 1.0、ControlNet strength 1.0（start 0.0 → end 1.0）
- 串联顺序：`CLIP → Depth ControlNet → NormalBAE ControlNet → KSampler`
- 分辨率：1024×1024（右侧导出面板点「1:1」，不使用 640×360 四宫格预览下载）
- ComfyUI 安装位置（不进 Git）：仓库外并列目录 `ComfyUI/`
- 底模：`ComfyUI/models/checkpoints/v1-5-pruned-emaonly.safetensors`
- ControlNet：`ComfyUI/models/controlnet/`
  - `control_v11f1p_sd15_depth.fp16.safetensors`
  - `control_v11p_sd15_normalbae.fp16.safetensors`
- 生成图目录：`experiments/out/`（不进 Git）

## 1. 基线机位三组对照（2026-12-07）

条件图：`experiments/out/depth.png` 与 `normal.png`（1024×1024，commit `7cf94ef`）。棚内实际站位：前景中下一条胶囊；左为矩形柜台旁站立人偶；中后为站立人偶及身后胶囊；右为桌椅坐姿人偶与楼梯。提示词写两人，三维场景含三个人偶；F5 只比左右站位、遮挡与透视，不改提示词。

| 组 | 文件 | 条件 | 左右 / 遮挡 | 记录的失败与伪影 |
|----|------|------|-------------|------------------|
| 1 | `g1-text-only.png` | 只有提示词 | 失败 | 满屏无关摄影师与灯架，完全对不上棚 |
| 2 | `g2-depth.png` | Depth only（`depth.png`） | 基本保住 | 保留大致布局，但后墙出现多余人脸、后胶囊变布帘、多出人物 |
| 3 | `g3-depth-normal.png` | Depth + Normal（`depth.png` + `normal.png`） | 保住 | 柜台、楼梯、胶囊与遮挡完整保持；左下多一小块伪影、中间人脸像假人、保留 3 人 |

## 2. 跨镜头泛化对照（Shot 2 与 Shot 3，相同锁定提示词与种子）

在同一场景与灯光不变的条件下切换保存的机位，分别导出 1024×1024 深度与法线图做 Depth only 与 Depth + Normal 对照：

| 机位 | 输入图（本机 `out/`） | 输出图（本机 `out/`） | Depth only | Depth + Normal | 记录的失败与边界 |
|------|------------------------|------------------------|------------|----------------|------------------|
| Shot 2（第二机位） | `shot6uav0-depth.png`、`shot6uav0-normal.png` | `g2-shot6uav0.png`、`g3-shot6uav0.png` | 圆柱胶囊被压成平板；后墙多出人物 | 桌、柜、柱、楼梯、胶囊与坐姿全部恢复 | 假人脸；保留 3 人 |
| Shot 3（高角度机位） | `shot77kd1-depth.png`、`shot77kd1-normal.png` | `g2-shot77kd1.png`、`g3-shot77kd1.png` | 右侧楼梯消失；后胶囊变高暗镜；坐姿人物站起 | 楼梯、双胶囊与坐姿全部恢复 | 右侧人物双脚站上桌面；提示词写 2 人但几何条件覆盖文本计数仍保留 3 人 |

场景备份：`experiments/out/f5-scene.json`；开篇对比拼图：`experiments/out/prompt-vs-depth-normal.png`。所有生成图仅留本机，不进 Git。
