# 文档地图

本项目文档按「现行规范 / 架构图 / 改动记录 / 验收记录 / 上游合规副本」分层存放。正文统一使用 Member A–E，不按成员姓名建目录。

## 目录总览

| 目录 / 文件 | 用途 | 状态 |
|---|---|---|
| [`规范/`](#规范) | 通道导出约定、实际执行分工、验收终态、开源对照边界 | 生效 |
| [`figures/`](#架构图) | 系统架构图源文件（`.drawio` / `.svg`） | 生效 |
| [`改动记录/CHANGELOG.md`](改动记录/CHANGELOG.md) | 完整版本演进（v0.0 → v1.0 DepthStage） | 生效 |
| [`验收记录/`](#验收记录) | Member B、Member D 验收记录、证据图与结项补充 | 测试凭证 |
| [`上游/`](上游/upstream-greybox-README.md) | `greybox-previs-studio`（MIT）原版许可证、说明与配图 | 只读合规 |

---

## 规范

| 文件 | 用途 |
|---|---|
| [`规范/导出约定.md`](规范/导出约定.md) | DepthStage v1.0 通道口径、深度极性、NormalBAE 法线重映射与阴影材质 |
| [`规范/实际执行分工.csv`](规范/实际执行分工.csv) | Member A–E 实际职责、验证方式与通过标准 |
| [`规范/验收.md`](规范/验收.md) | P1–P3、F1–F5 验收条目与结项终态 |
| [`规范/参考项目.md`](规范/参考项目.md) | 开源对照边界：参考什么、不拷什么 |

## 架构图

- [`figures/DepthStage-Architecture.drawio`](figures/DepthStage-Architecture.drawio) — 架构图源文件
- [`figures/DepthStage-Architecture.svg`](figures/DepthStage-Architecture.svg) — 矢量导出

## 验收记录

- [`验收记录/Member-B-Acceptance-2026-11-16.md`](验收记录/Member-B-Acceptance-2026-11-16.md) 与 [`验收记录/member-b-evidence-2026-11-16/`](验收记录/member-b-evidence-2026-11-16/)
- [`验收记录/Member-D-Acceptance-2026-11-28.md`](验收记录/Member-D-Acceptance-2026-11-28.md)

---

## 其他入口

- 源码职责说明：[`../src/README.md`](../src/README.md)
- 下游对照步骤与锁定记录：[`../experiments/README.md`](../experiments/README.md)、[`../experiments/F5-lock.md`](../experiments/F5-lock.md)
- 验收与示例脚本说明：[`../scripts/README.md`](../scripts/README.md)
- Agent 协作规则：[`../AGENT.md`](../AGENT.md)

## 入库规则

| 类别 | 说明 |
|---|---|
| 提交到 GitHub | `规范/`、`figures/*.drawio`、`figures/*.svg`、`改动记录/CHANGELOG.md`、`验收记录/`、`上游/` |
| 仅留本机（不入库） | 根目录 7 份课程交付/政策文件（报告/提案/PPT/演示视频/评分与答辩顺序 PDF）、`experiments/out/`、ComfyUI 与模型权重 |
