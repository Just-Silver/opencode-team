<!-- 职责：贡献者的环境准备、提交与分支规范、PR/Issue 流程、本地调试、npm 分发与发版；不写：使用教程、设计契约、验证命令细节。 -->

# 贡献指南

文档地图见 [AGENTS.md](AGENTS.md#文档地图)。

## 环境

- Node ≥ 24；Server 源码由宿主直接加载，测试使用 Node 原生类型擦除，无 npm 运行时依赖。
- TUI 入口发布前需要 `npm run build:tui`（`prepack` 自动执行）；本地目录调试加载源码，不需要构建。
- Desktop 界面按 OpenCode Desktop (Rune) 契约 1.22 提供 `plugin.toml` + Psychoscript 源码，
  宿主直接加载，开发与发布都不需要构建。
- `npm install --no-package-lock` 安装类型检查、测试与 TUI 构建所需依赖；Node 单测、本地 Server 与 TUI 加载不需要这些依赖。
- Prompt 生成物按字节校验；`.gitattributes` 让 Windows 检出时也保留其 LF。
- 源码在 `plugin/opencode-team/`，模块划分与数据流见 [TUI Dashboard](docs/team-tui.md)；
  Desktop 架构见 [Desktop GUI](docs/team-gui.md)；
  策略、存储、Agent 注册与迁移边界见[策略契约](docs/team-policy.md)与[团队 Agent](docs/team-agents.md)。

### 开发依赖兼容性

开发用的 `@opentui/core` 与 `@opentui/solid` 对齐 `@opencode/theme` 所用的 OpenTUI 版本，避免旧版
`babel-plugin-module-resolver` 依赖 `glob` 的默认导出。发布包仍由宿主提供 [TUI 运行时](#npm-分发)。
`@opentui/core` 声明需要 Node ≥ 26.4，Node 24 下 npm 默认会提示 `EBADENGINE`。启用
`engine-strict` 的开发环境请使用满足该要求的 Node 版本。

`overrides` 只覆盖开发依赖树中的 `glob` 13 和 `minimatch` 10，待上游支持安全版本后移除。
升级时应同时验证文件匹配和本地包的打包、解压。`pacote` 21 的 `tar.c()` 调用依赖 Node 流的
`.on()` 和 `.pipe()`，直接覆盖到 `tar` 8 会破坏打包，需等上游适配或提供兼容的安全修复。

## 开发前准备

改本仓库源码前先运行：

```bash
npm run dev:prepare
```

它依次做三件事：定位全局配置（`OPENCODE_CONFIG` 优先，否则 `~/.config/opencode/opencode.json(c)`）、
检查冲突（旧包、npm 项与本地目录并存、路径指向仓库根）、把 npm 项改写为本地目录并在写入前
备份为 `.bak`。已就绪时不做任何写入，可重复执行。Desktop GUI 由 Rune 宿主直接读取本地插件目录中的
`plugin.toml` 与源码，不需要预构建产物。

- `--check` 只报告不写盘；`--verify` 追加类型检查与单测；`--json` 输出机器可读结果。
- 冲突以非 0 退出并列出原因，脚本不会自行删除任何插件项；重复或畸形的 `plugins` 同样报冲突，
  不会生成第二个同名键。
- 改写前把原文件备份为同目录的 `<配置文件>.bak`（配置原本不存在时不生成）；无改动时不写盘，
  也不会覆盖备份。回滚时用该文件覆盖回去。
- 改完必须完全退出并重启客户端；TUI 入口只在启动时加载。

## 开发后收尾

开发结束、准备切回 npm 版本时运行：

```bash
npm run dev:cleanup
```

它把全局配置里本仓库的 `{ "package": ... }` 换回 `"@justsilver/opencode-team"`（改写前备份为 `.bak`），
并删除 `~/.cache/opencode/npm/@justsilver/opencode-team@*` 插件缓存，避免宿主继续加载旧副本。
已指向 npm 时不做写入，可重复执行；`--check` 只报告，`--json` 输出机器可读结果。
完成后必须完全退出并重启客户端。

## 提交规范

- 提交信息用**简体中文**，首行是一句可读的结论，如 `feat: 禁止 QA/Reviewer 继续派生子代理`。
- 首行前缀表示变更性质：`feat`、`fix`、`docs`、`refactor`、`test`、`chore`、`perf`。
- 一次提交只做一件事；不把重构、格式化与行为改动塞进同一提交。
- 详细动机、约束和取舍写在正文或对应文档里，代码注释只保留不显然的原因。
- 只提交与改动相关的文件；`dist/` 是构建产物不提交，`prompts.generated.ts` 是例外——必须提交并用
  `npm run check:prompts` 保证与 Markdown 同步。临时脚本、探针和本地调试配置不提交。

## 分支与 PR

1. 从最新 `main` 切分支，命名体现目的，如 `fix/dashboard-keys`、`docs/contributing-split`。
2. 改完先在本地跑完 [验证要求](AGENTS.md#验证要求)，再提交。
3. PR 标题与提交信息风格一致；描述写清三件事：要解决的问题、改了什么、怎么验证的。
4. 行为变化必须同步归属文档，并在同一 PR 里更新 `CHANGELOG.md` 的 `[Unreleased]`。
5. CI 必须全绿；真实 TUI 冒烟与视觉检查由维护者或用户手动完成，PR 里如实说明未覆盖的部分。
6. 不使用 force push 改写已推送的共享分支；合并前保持提交历史可读。

## Issue

- **Bug**：OpenCode 版本、安装方式（npm / 本地目录）、复现步骤、期望与实际、相关日志或面板报错。
- **功能建议**：要解决的场景、现有做法的不足、可接受的权衡；涉及模型覆盖时说明目标 Agent。
- 报告前先查[常见问题](README.md#常见问题)，并确认没有同时启用旧包、npm 包和本地目录三份。
- 不粘贴 token、OTP、存储内容或其他敏感信息。

## 本地调试

宿主只加载当前配置指向的那一份插件。运行 `npm run dev:prepare` 会自动完成下面的配置切换；
需要手动操作时按本节执行。改了本仓库源码不代表宿主会看到：

- 全局配置是 `~/.config/opencode/opencode.json`（Windows 为
  `C:\Users\<用户>\.config\opencode\opencode.json`）的 `plugins` 数组。
- 写 `"@justsilver/opencode-team"` 时运行的是 npm 已发布版本，本地改动无效；
- 调试本仓库改动时，把该项换成插件目录的绝对路径，并移除 npm 同名项（同一插件 ID 不能并存）：

  ```json
  { "package": "<仓库>/plugin/opencode-team" }
  ```

- 必须指向 `plugin/opencode-team` 而不是仓库根：宿主解析本地目录时，有 `package.json` 且声明
  `exports` 就按包导出解析（本仓库的 `./tui` 会落到 `dist/tui.js`，需要先构建）；没有
  `package.json` 才按根目录约定文件名 `index`（server）与 `tui`（TUI 源码）加载。指到
  `plugin/opencode-team` 时 Server 与 TUI 会加载源码。依据见 `packages/plugin/src/host.ts` 的 `resolve()`。
- 同一个本地目录可加载 Desktop GUI：`plugin/opencode-team/package.json` 的 exports 把
  `./gui-experimental` 指向 `./gui/plugin.toml`，宿主按 Rune 契约 1.22 直接读取清单和源码，无需构建。
  需要开发热重载时使用 `opencode-desktop --plugin-hot`（或开发构建的保存重载）；GUI 重载不会重启 Server 插件。
  首次以本地目录或包安装加载第三方 GUI 时，宿主会按文件哈希请求信任并列出 `server-rpc` 能力。
- TUI 入口更新后完全退出并重新启动客户端；TUI 入口只在启动时加载，不存在热更新。
- 要让用户拿到改动，只能按「npm 分发」升版本发布，不能在本地验证通过后假定已生效。

## 验证

自动验证命令与执行要求维护在 [AGENTS.md](AGENTS.md#验证要求)，不要在别处复制一份。
CI 与 Release 工作流执行同一组检查：版本一致性、角色提示词同步、类型检查、单测、构建与 GUI 契约预检
（`npm run bundle:check`）、`npm pack --dry-run`。
真实 TUI 与 Desktop 的交互、尺寸与视觉由人工验收，不提交临时渲染测试、探针和截图。

## npm 分发

版本单一来源为 `package.json`；发布前同步 CHANGELOG、`plugin/opencode-team/gui/plugin.toml` 的 `version`
并完成上述验证（`check:gui` 会校验两处版本一致）。
`publishConfig.tag = next`，npm 包白名单为插件源码、`plugin/opencode-team/gui`（`plugin.toml`、源码与图标）、
预编译的 `dist/**/*.js` 与 CHANGELOG；README、LICENSE 由 npm 自动收录。

TUI 必须发布预编译产物：npm 插件位于 `node_modules`，宿主不会转换该路径下的 `.tsx`
（anomalyco/opencode#39986），保留 JSX 会出现“首帧渲染后不重绘”或“找不到 `@opentui/solid`”。
`prepack` 会先校验角色提示词生成物（`npm run check:prompts`），再构建 TUI，最后用
`npm run check:gui` 校验 GUI 清单、能力、目录大小与导出；`exports["./tui"]` 指向 `dist/tui.js`，
构建细节见 [TUI Dashboard](docs/team-tui.md#构建)。
Desktop 的 `exports["./gui-experimental"]` 指向 `plugin/opencode-team/gui/plugin.toml`，
按 Rune 插件契约直接加载源码，校验规则见 [Desktop GUI](docs/team-gui.md#打包类型与加载)。

`@opentui/core`、`@opentui/solid`、`solid-js` 声明为 **optional** peerDependencies
（`peerDependenciesMeta`）：编译产物用普通 import 引用它们，宿主的运行时改写会指向宿主实例，
npm 不应再装一份副本。发版后装到空目录，确认 `node_modules` 里只有 `@justsilver/opencode-team`，
并且 tarball 含 `dist/tui.js` 与 `plugin/opencode-team/gui/plugin.toml`。

发版规则：

- **版本号必须先向用户确认**，再改 `package.json`、`plugin/opencode-team/gui/plugin.toml` 与 `CHANGELOG.md`；
  三处版本必须一致。
- 不复用已发布或已撤回的版本号；`0.0.0-stage` 这类占位版本不影响安装。
- 版本已存在于 registry 时工作流直接失败，不会建 tag 或 GitHub Release；如果 npm 已发布但 tag/Release
  缺失，需要手动补建。
- 若发布报签名透明日志 `TLOG_CREATE_ENTRY_ERROR`（409），先查 registry。确认目标版本仍不存在后，
  可用同一提交、同一版本重新运行 Release，保留 Trusted Publishing 和来源证明；不要改用无签名发布。
- 不要用 `npm publish --dry-run` 做预检，它会因版本已存在而失败；用 `npm pack --dry-run`。
- 正式版只能手动 dispatch，不能靠推正式 tag 发布。

流水线：`ci.yml` 在 push `main` / PR 上跑版本一致性 + 角色提示词同步 + 类型检查 + 单测 + 三端构建预检
（`bundle:check`）+ 打包预检；
`release.yml` 用 npm Trusted Publishing（OIDC，无长期 token）发版：

| 触发 | 行为 |
|---|---|
| push 预发布 tag（如 `v0.2.2-beta.0`） | 校验版本一致 → `npm publish --tag next` → 建/更新 GitHub Release（标 prerelease） |
| push 正式 tag（如 `v0.2.2`） | **拦下并报错**，正式版只能手动发 |
| 手动 Run workflow（默认 `publish=false`） | 只做 `npm pack --dry-run` |
| 手动 Run workflow（`publish=true` [+ 正式版需 `stable=true`]） | 发布当前版本，并补建 tag 与 Release |

预发布版本号含 `-` 才会发到 `next`；`package.json` 版本与 tag 不一致会在校验步骤直接失败。

### 发版清单

1. 确定版本号（维护者决定）：beta 用 `X.Y.Z-beta.N`，正式版去掉后缀。
2. 改 `package.json`、`plugin/opencode-team/gui/plugin.toml` 与 `CHANGELOG.md` 顶部并保持一致；用户可见变化写进对应章节。
3. **发布前先运行 `npm run build:prompts`** 重新生成角色提示词；产物有变化就一并提交，再运行
   `npm run check:prompts` 确认同步。然后本地跑完 [验证要求](AGENTS.md#验证要求)；
   TUI 构建与 GUI 插件检查必须通过，生成的 bundle 不提交。
4. 提交并推 `main`，等 CI 全绿。
5. beta：推 `vX.Y.Z-beta.N` tag，自动发到 `next`；正式版：Actions → Release → Run workflow，
   勾 `publish` + `stable`，发到 `latest`。
6. 发布后核对 `npm view @justsilver/opencode-team dist-tags`、tarball 含 TUI 构建产物与 GUI 的
   `plugin/opencode-team/gui/plugin.toml`、空目录安装后 `node_modules` 里只有插件本体。
7. 安装验收通过后才发正式版。已发布版本不可覆盖，出问题就递增 beta 序号重发。
8. 本机插件缓存可能仍指向旧版本，必要时删除 `~/.cache/opencode/npm/@justsilver/opencode-team@next`
   再完全重启。

### 首次发布（人工一次）

新包名 `@justsilver/opencode-team` 是全新的 npm 包，OIDC 无法创建新包（`PUT` 报 404），
所以**第一个版本必须在交互终端手工发**：

```bash
npm login
npm whoami
node scripts/changelog.mjs check --tag v0.2.0
npm publish --tag next
npm view @justsilver/opencode-team dist-tags versions --json
```

首发后到 npm → 该包 → Settings → Trusted publishing 登记仓库、Workflow filename `release.yml`、
Environment 留空，并允许 `npm publish`；新配置须在 2 天内完成一次成功发布，否则过期。
GitHub 仓库已改名为 `Just-Silver/opencode-team`，`package.json` 的 homepage/repository/bugs
已同步；登记 trusted publisher 时使用该仓库名。

首发后必须核对实际 dist-tag，不能仅靠 `--tag next` 假定 `latest` 一定不存在。
发布后 npm 可能存在元数据与 tarball 的传播延迟；确认版本、标签和 tarball 都可取后再宣告可安装。

### 旧包弃用（已执行）

旧包 `@justsilver/opencode-subagent-model` 的全部版本已执行：

```bash
npm deprecate @justsilver/opencode-subagent-model "Renamed to @justsilver/opencode-team; see migration guide"
```

规则：

1. 旧包保留可安装，不撤包，避免已锁版本的用户无法重装；
2. 不再向旧包发布新版本，只通过 deprecate 提示迁移；
3. 需要改提示文案时重复执行 `npm deprecate`（可只针对单个版本范围），不要再发版本。
