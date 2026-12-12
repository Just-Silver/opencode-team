<!-- 职责：记录 V2.1.2 交付范围、快照、自动验证和待验事项；不写：角色规范、独立验收结论。 -->

# V2.1.2 验证记录

## 基线与范围

开始时 `git status --short --branch -uall` 显示 `main` 已暂存 26 个文件，工作区没有额外的未暂存或未跟踪变更。`git rev-parse HEAD` 为 `a81009b870c31a32db05d718ebef06b08d77a75c`。本轮以 `git write-tree` 记录的 V2.1.1 暂存树 `4d3bd6e2d0f1642c8a9c8896a002f2f926002450` 为基线，避免将既有工作混入本次补丁。

仅修改 Orchestrator 的门禁记录和风险判定、QA 的 PASS WITH RISK 条件。Reviewer 第 44、63、67–69 行已覆盖严重度、原判保留、必须修复的问题和非阻断备注，原文未修改。`scripts/build-prompts.mjs` 从三份 Markdown 生成运行时常量，`team-agents.ts` 读取这些常量。报告快照不参与运行时注册。

## 快照证据

SHA-256 对应 `plugin/opencode-team/` 下的工作区原始字节。源文件使用 CRLF，生成物使用 LF。三份交付快照均包含完整 Frontmatter。

| 文件 | SHA-256 | 相对 V2.1.1 |
| --- | --- | --- |
| [prompts/orchestrator.md](orchestrator-v2.1.2.md) | `D3AB7EE0A165646812769B1BEA2F3FD9F76C069C6315A3353BA4D175395D1D99` | +8 / −4 |
| [prompts/qa.md](qa-v2.1.2.md) | `CC319479D51BF4FD8639F40F8A67F8C62D04B9B7CCD6408C147CECC1E7E938D1` | +1 / −1 |
| [prompts/reviewer.md](reviewer-v2.1.2.md) | `5E12F2052DC004B876F51FA0CD0123576489EC4A03C29B399B89EF6A5A20DF52` | 未修改，提供完整副本 |
| [prompts.generated.ts](../../../plugin/opencode-team/prompts.generated.ts) | `B1188FD273C9C65770766B4C1378FDE3EF9F505C0FF0E23D4DD24614B74BC164` | 自动生成，+9 / −5 |

## 本轮验证

| 检查 | 结果 |
| --- | --- |
| `npm run build:prompts`、`npm run check:prompts` | 生成成功，运行时内容与源文件同步。 |
| `node --test tests/prompts.test.ts tests/team-agents.test.ts` | 14 项通过，0 失败。覆盖提示词解析、生成、注册、面板数据与既有权限边界。 |
| `npm install --no-package-lock` | 依赖已就绪。npm 报告 22 个依赖漏洞和 esbuild 安装脚本提示，未改依赖或权限。 |
| `npm run typecheck`、`npm run build:tui`、`npm run build:gui` | 均通过。TUI 编译 14 个模块，GUI 转换 16 个模块。 |
| `node --test` | 167 项通过，0 失败，0 跳过，包含上述 14 项。 |
| `node scripts/changelog.mjs check`、`npm run bundle:check`、`npm pack --dry-run` | 均通过。包版本 0.2.10，预演包含 47 个文件，收录运行时生成物。 |
| 交叉自查 | 对照[职责矩阵](responsibility-matrix.md)核对专业结论、适用性及四种交付状态。[A–N 静态推演](consistency-review.md)共 14 项符合预期。 |
| 快照与 Diff | 以 Node.js 比较三份快照字节、原 Frontmatter 和注册后的 `description`、`system`。使用 `git diff --check` 检查源变更，`git diff --cached --check` 检查对基线的源文件与 Markdown 增量。 |

[changes-v2.1.2.diff](changes-v2.1.2.diff) 使用 `git diff --cached --full-index --no-color --no-ext-diff` 相对上述暂存树直接生成，含三个插件文件及六份审查 Markdown，排除补丁自身。正向检查使用基线临时索引，反向检查使用当前工作区。旧版审查包不参与差异。

## 后续独立验收

本轮由主代理直接修改和自查。按任务要求，独立 QA、Reviewer 留待后续执行，均为 NOT RUN，未取得独立结论或授权例外。未启动真实 OpenCode 会话，未验证模型遵循度。没有新增程序级门禁、状态机或审批流程。
