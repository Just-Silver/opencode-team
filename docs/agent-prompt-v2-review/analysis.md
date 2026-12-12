<!-- 职责：记录角色提示词 V2 修改前的基线、问题和优化方案；不写：当前运行配置、最终验收结果。 -->

# 角色提示词 V2 现状分析与优化方案

## 基线与范围

修改前在仓库根目录执行 `git status --short --branch --untracked-files=all`，仅输出 `## main...origin/main`。`git rev-parse HEAD` 为 `a81009b870c31a32db05d718ebef06b08d77a75c`。无暂存、未暂存或未跟踪变更。`docs/agent-prompt-v2-review/` 原先不存在。基线 `npm run check:prompts` 通过。

已逐份阅读全文。下表行号对应上述提交，路径均相对于 `plugin/opencode-team/prompts/`。

| 来源 | 保留的能力 | 缺口与处理方案 |
| --- | --- | --- |
| `orchestrator.md` 第 10–50 行 | 按复杂度分工、提前明确验收条件、按证据裁决、失败后调整策略 | 委派只列通用范围，未明确禁改项与共享文件责任。补齐写前基线、单人串行写入、Git 授权、重大变更 Diff、复杂任务回报和逐项验证状态。 |
| `qa.md` 第 10–42 行 | 从原始需求确定预期、保留有效失败用例、区分失败原因、独立回归 | 合并重复的覆盖维度，补全可复现证据、四类结论、修复授权和独立复验交接。 |
| `reviewer.md` 第 10–55 行 | 独立追踪调用链、检查测试有效性、针对性验证、拒绝风格误报 | 原有严重程度缺少统一尺度。按实际影响分级，将位置、触发条件、根因和建议关联到同一问题，区分推测与已证实缺陷。 |

## 配置与引用核查

1. 仓库未跟踪 `opencode.json(c)`。依照 [OpenCode V2 插件入口约定](https://opencode.ai/docs/build/plugins)，本项目 `package.json` 的 `.` 和 `./server` 均指向 `plugin/opencode-team/index.ts`。这是插件内部的提示词源文件，格式由本仓构建脚本决定。
2. `scripts/build-prompts.mjs` 的 `ENTRIES` 明确指定上述三个文件。`parsePrompt` 只允许 `description` 和注释，正文经换行归一化、首尾去空白后作为 `system`。保留原 Frontmatter，仅调整正文。
3. `index.ts` 的 `setup` 调用 `team-agents.ts` 的 `registerTeamAgents`。该模块从受 Git 跟踪的 `plugin/opencode-team/prompts.generated.ts` 导入三个常量，通过 `ctx.agent.transform` 注册一个 primary 和两个 subagent。`team-ids.ts` 同时列出内置 `general`、`explore`。注册、模型策略与工具授权保持原状，详见[角色与权限](../team-agents.md)和[策略契约](../team-policy.md#agent-注册)。
4. `npm run build:prompts` 从三份 Markdown 生成运行时副本。只更新源文件会导致注册内容滞后，`check:prompts`、`tests/prompts.test.ts` 与 `prepack` 将发现不一致。同步生成物涉及第四个已跟踪文件，需区分手写目标和派生产物。`changes.diff` 仅收录三份源文件。

## 重叠与取舍

QA 和 Reviewer 都可执行验证，前者判断行为是否满足验收条件，后者核查具体实现假设和测试有效性。两者默认将修复交回主代理协调，由 General 实现。QA 自修后须另行独立复验。主代理复核证据并决定交付，避免把测试通过、没有发现缺陷或代理自述混作同一结论。Explore 提供事实和依赖关系。

沿用现有章节，在对应角色中分别维护验收标准、审查分级和交付状态。复杂任务使用建议报告结构，简单任务保留短路径。避免把整套模板复制到主代理或增加运行时字段。此目录保存本次审查快照，后续提示词仍以插件源文件为准。

## 范围确认与执行检查项

用户在 Phase 1 后明确授权运行 `npm run build:prompts`，额外同步一份运行时生成物。保留三份源文件的独立 Diff，生成物由现有脚本复现。除本目录的交付资料外，不修改其他文件。

- [x] Phase 1　记录基线，核对原文、注册关系、职责重叠和配置约束。
- [x] Phase 2　按角色修改正文，保护 Frontmatter 与原有有效规则。
- [x] Phase 3　交叉检查五个角色、授权、证据、风险和简化路径，详见[职责矩阵](responsibility-matrix.md)和[一致性审查](consistency-review.md)。
- [x] Phase 4　对照基线检查 Git 范围与真实 Diff，核验快照。
- [x] Phase 5　汇总[验证证据、未验证范围与交付物](verification.md)。
