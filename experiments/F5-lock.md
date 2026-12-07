# F5 锁定（不要改提示词和种子）

- 日期：2026-12-07
- 导出用 commit：`7cf94ef`
- 提示词（三组同一句）：

```
two people standing in a photography studio, one person in the front left, one person behind on the right, full body, photorealistic
```

- 种子：`12345`
- 分辨率：1024×1024（导出面板点「1:1」）
- ComfyUI 安装位置（不进 Git）：`D:\Coding_Project\CS440\ComfyUI`
- 底模：`D:\Coding_Project\CS440\ComfyUI\models\checkpoints\`
- ControlNet：`D:\Coding_Project\CS440\ComfyUI\models\controlnet\`
  - `control_v11f1p_sd15_depth`
  - `control_v11p_sd15_normalbae`
- 生成图目录：`experiments/out/`（不进 Git）

## 三组结果（2026-12-07，不改提示词、不改种子）

对照图是 `experiments/out/depth.png` 与 `normal.png`（1024×1024，commit `7cf94ef`）。棚内实际站位：近处中下一条胶囊；左为长方块旁站立人偶；中后为站立人偶及身后胶囊；右为桌椅坐姿人偶与台阶。提示词写两人，三维里主体更多；F5 只跟深度/法线比左右和遮挡。

底模：`v1-5-pruned-emaonly.safetensors`。种子：`12345`。

| 组 | 文件 | 条件 | 左右 | 遮挡 | 失败怎么变形 |
|----|------|------|------|------|----------------|
| 1 | `g1-text-only.png` | 只有提示词 | 失败 | 失败 | 满屏摄影师与灯架，对不上棚 |
| 2 | `g2-depth.png` | `control_v11f1p_sd15_depth.fp16.safetensors` + `depth.png` | 基本保住 | 基本保住 | 主站位还在；墙上多人像、后胶囊画成布帘、多出人物 |
| 3 | `g3-depth-normal.png` | 上一项 + `control_v11p_sd15_normalbae.fp16.safetensors` + `normal.png` | 保住 | 保住 | 几何最齐；左下多一小块、中间人脸像假人 |

场景备份：`f5-scene.json`。生成图不进 Git。
