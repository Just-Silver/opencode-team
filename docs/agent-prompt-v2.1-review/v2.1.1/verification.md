<!-- 职责：记录 V2.1.1 的工作区基线、快照、验证结果和待验范围；不写：历史版本的验收记录、程序级门禁设计。 -->

# V2.1.1 验证记录

## 基线与交付范围

`git status --short --branch -uall` 显示分支为 `main`，`git rev-parse HEAD` 为 `a81009b870c31a32db05d718ebef06b08d77a75c`。开始时已有 19 个暂存文件，包括四个插件文件和两版共 15 份审查资料。无未暂存或未跟踪文件。`git write-tree` 记录的 V2.1 暂存基线为 `0f3e10d44894a2fda5bb84e9e50abe75e33d110d`。

本次只改三个角色的 Markdown 正文，通过 `npm run build:prompts` 生成 `plugin/opencode-team/prompts.generated.ts`。既有报告保留原样。当前子目录单独保存本版本三份快照、[职责矩阵](responsibility-matrix.md)、[一致性审查](consistency-review.md)、本记录和[真实增量补丁](changes-v2.1.1.diff)。

## 代码快照

下表列出 `plugin/opencode-team/` 下的工作区文件。SHA-256 按原始字节计算，源文件使用 CRLF，生成物使用 LF。快照包含完整 Frontmatter。运行时读取生成物中的 `description` 和 `system`，不直接读取报告副本。

| 文件 | SHA-256 | 相对暂存基线 |
| --- | --- | --- |
| [prompts/orchestrator.md](orchestrator-v2.1.1.md) | `86FF840CA3FA19A42C08F98AA6209972D9973C17771055D3F57D6F6F54562055` | +6 / −3 |
| [prompts/qa.md](qa-v2.1.1.md) | `82A45A5B6C94ECAE0CD8BC14B1035CE2A06E36B294B38A90BFDFEC648C3E05A1` | +3 / −1 |
| [prompts/reviewer.md](reviewer-v2.1.1.md) | `5E12F2052DC004B876F51FA0CD0123576489EC4A03C29B399B89EF6A5A20DF52` | +4 / −1 |
| [prompts.generated.ts](../../../plugin/opencode-team/prompts.generated.ts) | `B00AD496DF5608657AF785FF0755B6868DDD642ACB26400765A450AE4412072D` | +13 / −5 |

## 执行证据

| 检查 | 实测结果 |
| --- | --- |
| `npm run build:prompts`、`npm run check:prompts` | 已生成，Markdown 与运行时生成物同步。 |
| `node --test tests/prompts.test.ts tests/team-agents.test.ts` | 14 项通过，0 失败。覆盖注册文本、面板数据、权限及既有角色边界。 |
| `npm install --no-package-lock` | 依赖已就绪。npm 报告 22 个依赖漏洞及 esbuild 安装脚本授权提示，本次未调整依赖或脚本权限。 |
| `npm run typecheck`、`npm run build:tui`、`npm run build:gui` | 均通过，TUI 编译 14 个模块，GUI 转换 16 个模块。 |
| `node --test` | 167 项通过，0 失败、0 跳过。含前述相关测试，不重复计数。 |
| `node scripts/changelog.mjs check`、`npm run bundle:check`、`npm pack --dry-run` | 均通过。包版本仍为 0.2.10，预演收录 47 个文件，包含运行时生成物。 |
| 文本自查 | 按原始要求对照三份提示词，完成十项交叉检查和 A–G 七个场景的静态推演。结果见[一致性审查](consistency-review.md)。 |
| Git 与文件核验 | `git diff --check` 检查源变更。以暂存基线生成 `git diff --cached --full-index --no-color --no-ext-diff`，补丁含四个插件文件与本目录六份 Markdown，不含补丁自身。核对原版资料、三份快照字节、注册字段和补丁正反向适用性。 |

## 后续独立验收

本轮由主代理直接修改并自查，未调用 General。按用户要求保留后续独立验收，QA 和 Reviewer 均未对本版本出具独立结论，未沿用旧版结论。未申请风险例外。未启动真实 OpenCode 实例，未验证真实模型的指令遵循度。没有增加程序级约束。
