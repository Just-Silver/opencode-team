<!-- 职责：记录 V2.1 提示词验证、快照和交付证据；不写：其他版本的验证记录、提示词规范、通用操作流程。 -->

# V2.1 验证记录

## 范围和工作区基线

本次验证的是提示词中的协作规则。因涉及否决权和交付判断，启用 QA 进行需求验收、Reviewer 检查冲突和绕过路径。三份相关文本由主代理统一修改，未单独调用 General。没有修改插件执行逻辑、注册、模型、工具权限或业务代码。

`git rev-parse HEAD` 为 `a81009b870c31a32db05d718ebef06b08d77a75c`，分支为 `main`。开始时 `git status --short --branch --untracked-files=all` 显示下表四个插件文件已有未暂存修改，暂存区为空。旧版目录已有 8 份未跟踪文件。修改前快照与源文件逐字节相同，`npm run check:prompts` 通过。

V2.1 仅更新四个插件文件。独立目录 `docs/agent-prompt-v2.1-review/` 新增职责矩阵、一致性审查、验证记录、三份提示词快照和增量补丁。旧版目录的八个文件与任务开始时逐字节一致。运行时从 `plugin/opencode-team/prompts.generated.ts` 导入提示词，报告副本不会用于注册。

## Code Snapshot / Version

以下文件位于 `plugin/opencode-team/`。SHA-256 基于工作区原始字节。三份源文件为 CRLF，生成物为 LF。最后一列为相对未提交 V2 的增删行数。

| 文件与对应快照 | 最终 SHA-256 | 增删 |
| --- | --- | --- |
| [prompts/orchestrator.md](orchestrator-v2.1.md) | `37BA547BFCD1528A73F95659B6FD43479A1B76E4574CECFA0A8685F6C15F8A42` | +20 / −3 |
| [prompts/qa.md](qa-v2.1.md) | `4040289D560A299659FDE848CB2B4B153DB7EA4E807465B2ACF84A979477C726` | +15 / −5 |
| [prompts/reviewer.md](reviewer-v2.1.md) | `C2D5497A973A5285019D39D39A85A5D6AACEB2612B02D5E32090EF6EE669EAEF` | +22 / −3 |
| [prompts.generated.ts](../../plugin/opencode-team/prompts.generated.ts) | `01A25291FC1A095F534CDC51E5B70CD9989AEC8EB9640D6BA11B9EB8C4D11EAF` | +57 / −11 |

## 核查步骤和实测结果

| 检查 | 实际证据 |
| --- | --- |
| 编辑与生成 | 三轮均执行 `npm run build:prompts` 和 `npm run check:prompts`，均退出 0。`scripts/build-prompts.mjs` 按 Markdown 生成三个常量，`team-agents.ts` 据此设置 `description` 与 `system`。 |
| 相关回归 | 三轮执行 `node --test tests/prompts.test.ts tests/team-agents.test.ts`，每次均 14 项通过，0 失败、0 跳过。测试覆盖生成同步、注册、角色边界、权限和用户覆盖，不能证明模型遵循度。 |
| 规则推演 | 依据[职责矩阵](responsibility-matrix.md)与三个角色正文逐项核对。A–I 的预期、实际规则、通过情况及绕过检查见[一致性报告](consistency-review.md)。 |
| 快照与生成物 | 比较源文件与三份交付快照的完整字节，核对 V2 Frontmatter 未变，`parsePrompt` 结果与 `TEAM_AGENTS` 注册值一致。 |
| Git 范围 | `git diff --check` 和独立索引下的 `git diff --check` 检查改动。`git diff --cached --exit-code` 确认项目暂存区未动。 |

## 独立门禁汇总

| 检查项 | 状态 | 依据 |
| --- | --- | --- |
| General 实现 | 未调用，主代理直接完成 | 本次仅调整三份相互关联的角色正文，实际交接版本为上表四文件快照。 |
| QA 验收 | PASS | 最终快照核对通过，A–I 推演保持有效。 |
| Reviewer 审查 | APPROVE | 独立复审确认前轮备注已解决。原始结论留在[独立复核记录](consistency-review.md#独立复核记录)。 |
| 版本一致性 | 已验证通过 | 实现、QA、Reviewer 与交付版本的 HEAD 一致，运行时快照均为 `01A25291FC1A…1EAF`，源文件同步。复核过程中仅报告目录的记录继续变化，不参与构建或注册，不影响判定依据。 |
| 未解决阻断项 | 无 | 两个角色均未报告阻断项。 |
| 用户授权例外 | 无 | 无需例外，未把批准生成运行时副本视为风险授权。 |

最终交付状态为 **READY**，仅限本次提示词和配套交付资料。

## V2.1 增量补丁

上一版尚未提交，直接对 HEAD 取差异会混入上一轮工作。修改前用临时独立 Git 索引保存基线，树标识为 `41cf6ee20a5398fb56f21f0d0c1da320014dd710`。在临时索引中用 `git add -N` 标记本目录六份新 Markdown，再以实际仓库为工作目录执行 `git diff --no-color --no-ext-diff --full-index`，限定四个插件文件和本目录，直接输出 [changes-v2.1.diff](changes-v2.1.diff)。补丁含 10 个文件，不包含补丁自身或任何旧版报告。生成物有独立的 `diff --git` 段。使用 `git apply --check` 检查基线正向应用，使用 `git apply --check --reverse` 检查当前工作区反向应用。

## 未验证范围

按任务范围未重跑全项目构建、全套测试或真实 OpenCode 客户端。未实现程序级门禁，未验证模型在实际会话中始终遵守这些规则。
