<!-- 职责：记录 V2 提示词验证环境、实际命令、结果和证据范围；不写：提示词规范、项目通用操作流程。 -->

# V2 验证记录

所有命令从仓库根目录执行。环境为 Windows x64（10.0.26300）、PowerShell 7.6.11、Git 2.55.0.windows.1、Node.js v26.15.0、npm 11.21.3。基线见[现状分析](analysis.md)。

## 构建与回归

| 实际命令 | 预期与实测结果 |
| --- | --- |
| `npm install --no-package-lock` | 退出 0，依赖已就绪，审计 411 个包。未新增锁文件。警告见下文。 |
| `node --test tests/prompts.test.ts tests/team-agents.test.ts` | 修改前及生成后均 14 项通过。覆盖 Markdown 解析、Agent 注册、面板数据、角色边界、内置角色保护、权限和用户覆盖等。 |
| `npm run check:prompts` | 基线通过。只改三份 Markdown 后预期检出不同步，实际退出 1，生成物第 24 行仍是旧 Explore 描述。生成后复查退出 0。 |
| `npm run build:prompts` | 退出 0，按授权生成 `plugin/opencode-team/prompts.generated.ts`，未手改派生文件。 |
| `npm run typecheck` | 退出 0，主项目与 GUI 的 TypeScript 检查均通过。 |
| `npm run build:tui` | 退出 0，编译 14 个 TUI 模块。 |
| `npm run build:gui` | 退出 0，Vite 转换 16 个模块并输出 `dist/gui-experimental.cjs`。 |
| `node --test` | 退出 0，167 项通过，失败、跳过、取消和待办均为 0。 |
| `node scripts/changelog.mjs check` | 退出 0，`package.json` 与 CHANGELOG 顶部均为 0.2.10。 |
| `npm run bundle:check` | 退出 0，Server 和 TUI 打包成功，GUI 单文件与 npm 收录检查通过。 |
| `npm pack --dry-run` | 退出 0，预演包含 47 个文件，包含运行时生成物，未收录审查报告。未发布。 |
| `git diff --check` | 退出 0。另用 `git ls-files --eol` 确认三份源文件恢复基线 CRLF，生成物保持 LF。 |

安装阶段 npm 报告 22 个依赖漏洞（19 个中危、1 个高危、2 个严重），并提示 `esbuild@0.28.2` 的安装脚本尚未列入 `allowScripts`。未修改依赖或放宽脚本配置。构建及打包检查均实际执行成功，未评估这些告警的可利用性。

## 快照与 Git 证据

以 `node --input-type=module -e` 调用 `node:assert/strict`，逐个对比基线 Frontmatter、当前 Markdown 经 `parsePrompt` 解析后的字段及 `TEAM_AGENTS` 中的注册值。三份 Frontmatter 均无变化，`description` 和 `system` 一致。QA、Reviewer 报告结构分别为 9 项和 7 项。

用 `Get-FileHash` 和 Node.js 文件字节比较检查本次交付快照。下表 SHA-256 针对当前工作区原始字节，三份 Markdown 使用 CRLF。Git 检出时的换行转换可能改变文件散列。

| 文件 | SHA-256 |
| --- | --- |
| [orchestrator-v2.md](orchestrator-v2.md) | `96266C073AACDB5FFCA824F0C26276E118F62DBB121D080F73FDE0C0589F51C1` |
| [qa-v2.md](qa-v2.md) | `43315DC08E65D28829073D4AEFE720071390EB6381F6A67162B398F3E31C0BBE` |
| [reviewer-v2.md](reviewer-v2.md) | `8700DCF7704EC6710BC02F9EB202F0A0FF6E7C915FAE88C5C6F58EBA20BE79C6` |
| [changes.diff](changes.diff) | `9A06FC6F9C9137B27F31029450B8C73D4672FC370049FE1AE6A8B14EFF4F5BBF` |

`changes.diff` 由 Git 直接输出。已跟踪的修改仅含三个源文件和用户授权同步的生成物。以下命令的 `--check` 只检查能否应用，不写入索引或工作区。

```powershell
$report = 'docs/agent-prompt-v2-review/changes.diff'
git diff --no-color --no-ext-diff --output=$report a81009b870c31a32db05d718ebef06b08d77a75c -- plugin/opencode-team/prompts/orchestrator.md plugin/opencode-team/prompts/qa.md plugin/opencode-team/prompts/reviewer.md
git apply --stat $report
git apply --check --cached $report
git apply --check --reverse $report
git diff --cached --exit-code
```

补丁包含 3 个文件，新增 64 行、删除 34 行。基线索引正向检查与当前工作区反向检查均通过，暂存区未变。仅使用该补丁复现时还需执行 `npm run build:prompts` 同步运行时副本。

用 Node.js 再次执行同一条 Git Diff 命令并比较标准输出，和补丁逐字节一致。`git diff --name-only`、`git ls-files --others --exclude-standard` 与预期路径集合一致，共 4 份已跟踪修改和本目录 8 份新增资料。三份快照均与实际源文件逐字节一致，报告中的四项散列及本地文件链接均已核对。

最终打包复查中，`npm pack --dry-run --json` 的输出混有 `prepack` 构建日志，PowerShell 直接解析全部输出失败。改用 `npm pack --dry-run` 核对原始清单与退出码，退出 0，清单含 `plugin/opencode-team/prompts.generated.ts`，包的 SHA-1 为 `88c152227e49d0b93aaeb444b9d649e2e5356c84`。

另一次补充检查在打包预演之后导入 `dist/team-server.js`，得到 `ERR_MODULE_NOT_FOUND`。检查 `scripts/build-tui.mjs` 第 88–108 行并复跑确认，`bundle:check` 后可导入该临时文件，`prepack` 中的 TUI 构建会清理旧 `.js`。实际 `exports["./server"]` 指向 `plugin/opencode-team/index.ts`，直接导入成功，插件 ID 为 `opencode-team`，入口 `setup` 可用。无需修改打包流程。

## 验证范围

自动测试核对角色注册时传入的文本和权限，以及面板使用的数据。人工交叉审查见[一致性报告](consistency-review.md)。未启动真实 OpenCode 实例，未进行 TUI、Desktop 交互冒烟或模型遵循度实验。没有提交、推送、发布或更改用户配置。
