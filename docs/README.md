# 文档地图

文字文档按用途分开放。课程与提案正文留在本目录；工程改动、成员验收、上游副本分别进子目录，避免和正文混在一起。

下面四个文件保持原位、不要挪动：

- [`Proposal_撰写框架.md`](Proposal_撰写框架.md)
- [`Proposal_template.tex`](Proposal_template.tex)
- [`新细化分工.pdf`](新细化分工.pdf)
- [`final_project_grade_policy_CG-(CS+SE)_261017.pdf`](final_project_grade_policy_CG-(CS+SE)_261017.pdf)

## 本目录：课程与提案

| 文档 | 用途 |
|------|------|
| [`PrevisPass_项目方案.md`](PrevisPass_项目方案.md) | 课程方案：动机、设计、实验、进度 |
| [`基线.md`](基线.md) | 首版要做和明确不做 |
| [`导出约定.md`](导出约定.md) | 四张图的分辨率、极性、法线空间、阴影材质 |
| [`参考项目.md`](参考项目.md) | 开源对照：借什么、不拷什么 |
| [`开源整合路线.md`](开源整合路线.md) | 早期整合讨论，正式对照以参考项目为准 |
| [`验收.md`](验收.md) | 提案和期末要拿出的结果 |
| [`大纲.docx`](大纲.docx) | 整合路线原文 |
| [`Proposal_撰写框架.md`](Proposal_撰写框架.md) | 提案章节提纲 |
| [`Proposal_template.tex`](Proposal_template.tex) | 提案 LaTeX 模板 |
| [`新细化分工.pdf`](新细化分工.pdf) | 组内细化分工原文 |
| [`final_project_grade_policy_CG-(CS+SE)_261017.pdf`](final_project_grade_policy_CG-(CS+SE)_261017.pdf) | 课程评分、节点、报告结构 |

范围以基线为准。通道字段以导出约定为准。课程评分 PDF 不改写。

## 子目录

| 目录 | 放什么 |
|------|--------|
| [`改动记录/`](改动记录/PATCHES.md) | 相对上游的补丁说明、版本小结 |
| [`验收记录/`](验收记录/Member-B-Acceptance-2026-11-16.md) | 已完成的成员验收与证据图 |
| [`上游/`](上游/upstream-greybox-README.md) | greybox-previs-studio 原文与配图（MIT 保留） |

改动记录：

- [`改动记录/PATCHES.md`](改动记录/PATCHES.md) — v0.0 相对上游改了什么
- [`改动记录/v0.2-summary.md`](改动记录/v0.2-summary.md) — 双机位、交互、撤销

验收记录：

- [`验收记录/Member-B-Acceptance-2026-11-16.md`](验收记录/Member-B-Acceptance-2026-11-16.md)
- [`验收记录/member-b-evidence-2026-11-16/`](验收记录/member-b-evidence-2026-11-16/)

源码旁的 `src/*/README.md` 只说明该目录职责，不重复约定正文。下游步骤在 [`../experiments/README.md`](../experiments/README.md)。Agent 入口是仓库根的 [`../AGENT.md`](../AGENT.md)。

## 规则

| 类别 | 说明 |
|------|------|
| GitHub | 提交 markdown、课程 PDF、大纲 docx |
| 只读 | 导出约定在组内确认后；评分 PDF；大纲 docx；上游副本 |
| 可编辑 | 本地图、验收状态、参考项目的许可证备注 |
| 不要放这里 | 生成图、`node_modules`、ComfyUI 工作流大文件 |
