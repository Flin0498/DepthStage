# 文档地图

约定与对照在本目录；改动记录、验收记录、上游副本在子目录。成员在文内只写 Member A–E，不写姓名。

## 本仓库已跟踪

| 文档 | 用途 |
|------|------|
| [`PrevisPass_项目方案.md`](PrevisPass_项目方案.md) | 方案：动机、设计、实验、进度 |
| [`基线.md`](基线.md) | 首版要做和明确不做 |
| [`导出约定.md`](导出约定.md) | 四通道分辨率、极性、法线空间、阴影材质 |
| [`参考项目.md`](参考项目.md) | 开源对照：借什么、不拷什么 |
| [`开源整合路线.md`](开源整合路线.md) | 早期设想与实际落地对照；引用以参考项目为准 |
| [`验收.md`](验收.md) | 条目与状态 |
| [`大纲.docx`](大纲.docx) | 早期整合路线原文 |
| [`新细化分工.pdf`](新细化分工.pdf) | 组内分工原文 |
| [`table-3.csv`](table-3.csv) | A–E 验收对照表 |
| [`figures/Previs-Architecture.drawio`](figures/Previs-Architecture.drawio) | 架构图源文件 |
| [`figures/Previs-Architecture.svg`](figures/Previs-Architecture.svg) | 架构图矢量导出 |

仓库中**没有** `Proposal_撰写框架.md`。下列文件只留本机，**不要加入 Git**：

- `CS440 Project Proposal.pdf`
- `Proposal_template.tex`
- 课程名单、答辩顺序、评分政策 PDF
- `figures/` 里与 SVG 重复的 PNG、Office 临时锁文件

## 子目录

| 目录 | 放什么 |
|------|--------|
| [`改动记录/`](改动记录/PATCHES.md) | 相对上游的补丁说明、版本小结 |
| [`验收记录/`](验收记录/Member-B-Acceptance-2026-11-16.md) | 已完成的成员验收与证据图 |
| [`上游/`](上游/upstream-greybox-README.md) | greybox-previs-studio 原文与配图（MIT 保留） |

改动记录：

- [`改动记录/PATCHES.md`](改动记录/PATCHES.md) — v0.0 相对上游改了什么；Member D 的三点光与四宫格补记在文内
- [`改动记录/v0.2-summary.md`](改动记录/v0.2-summary.md) — 双机位、交互、撤销；文末已接上后续合入项

验收记录：

- [`验收记录/Member-B-Acceptance-2026-11-16.md`](验收记录/Member-B-Acceptance-2026-11-16.md)
- [`验收记录/member-b-evidence-2026-11-16/`](验收记录/member-b-evidence-2026-11-16/)
- [`验收记录/Member-D-Acceptance-2026-11-28.md`](验收记录/Member-D-Acceptance-2026-11-28.md)

源码旁的 `src/*/README.md` 只说明该目录职责。下游步骤在 [`../experiments/README.md`](../experiments/README.md)。Agent 入口是仓库根的 [`../AGENT.md`](../AGENT.md)。

## 规则

| 类别 | 说明 |
|------|------|
| GitHub | 提交上表已跟踪的 markdown、`大纲.docx`、`新细化分工.pdf`、`table-3.csv`、架构图 drawio/svg |
| 不要提交 | 提案编译稿与 LaTeX、课程名单/答辩顺序/评分政策 PDF、生成图、`node_modules`、ComfyUI、课程答辩 PPT |
| 只读 | 导出约定的极性、空间和材质（改动须在文末记变更）；大纲 docx；上游副本 |
| 可编辑 | 验收状态、参考项目的许可证备注、本地图 |
