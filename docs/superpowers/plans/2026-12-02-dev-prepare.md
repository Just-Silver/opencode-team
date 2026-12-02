# 开发前准备脚本 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 提供 `npm run dev:prepare`，一条命令把 OpenCode 全局配置指向本仓库本地插件、刷新 Desktop 产物并给出重启提示。

**Architecture:** 新增 `scripts/dev-prepare.mjs`，把"配置改写"与"产物新鲜度"做成可单测的纯函数，CLI 只负责读写文件、备份和调用构建。配置改写采用字符串层面的 JSONC 感知替换，保留用户注释与缩进。

**Tech Stack:** Node ≥ 24（原生类型擦除、`node:test`）、无新增运行时依赖。

**Spec:** 本次对话确认的方案 A（未单独落设计文档）。

## Global Constraints

- 全程简体中文；提交信息用中文；不提交 `dist/`。
- 全局配置路径以官方文档为准：`~/.config/opencode/opencode.json(c)`，Windows 相同。
- 只改全局配置，不改项目级配置、不改 `default_agent`、不动 npm 缓存。
- 配置改写必须保留注释、尾逗号与缩进；冲突时不猜、不写。
- 测试只测业务行为，不测类型结构；文件读写用系统临时目录作为边界。
- 脚本默认幂等：已就绪时零写入。

## Review Focus

- 配置文件带注释或尾逗号：改写后注释与格式不能丢失。
- 同时存在 npm 项与本地目录项：必须报冲突并停止。
- `package` 指向仓库根而不是 `plugin/opencode-team`：必须拦下并给出正确路径。
- 连续执行两次：第二次不写盘、不新增备份。
- `build:gui` 失败：必须非 0 退出，不能打印"准备完成"。

---

### Task 1: 配置变更规划（纯函数）

**Files:**
- Create: `scripts/dev-prepare.mjs`
- Test: `tests/dev-prepare.test.ts`

**Interfaces:**
- Produces:
  - `NPM_PLUGIN = "@justsilver/opencode-team"`
  - `LEGACY_PLUGIN = "@justsilver/opencode-subagent-model"`
  - `localEntry(repoRoot: string): { package: string }` — 返回 `{ package: "<repoRoot>/plugin/opencode-team" }`，路径统一为正斜杠
  - `planConfig(text: string, repoRoot: string): { status: "change" | "unchanged" | "conflict", text?: string, issues: string[], notes: string[] }`
    - `plugins` 缺失 → `change`，在文件里追加 `plugins` 数组
    - 已是本仓库本地项且无 npm/旧包项 → `unchanged`
    - 有 npm 项 → `change`，原地替换为对象形式
    - npm 项与本地项并存、出现旧包、`package` 指向仓库根 → `conflict`，`issues` 说明原因

- [ ] **Step 1: 写失败测试**

在 `tests/dev-prepare.test.ts` 写：

```ts
import assert from "node:assert/strict"
import { test } from "node:test"
import { NPM_PLUGIN, LEGACY_PLUGIN, localEntry, planConfig } from "../scripts/dev-prepare.mjs"

const repo = "E:/repo/opencode-team"

test("npm 项被替换为本地目录，注释与缩进不变", () => {
  const text = `{
  // 保留我
  "plugins": [
    "@justsilver/opencode-providers",
    "${NPM_PLUGIN}"
  ]
}
`
  const plan = planConfig(text, repo)
  assert.equal(plan.status, "change")
  assert.match(plan.text!, /\/\/ 保留我/)
  assert.match(plan.text!, /\n    \{\n      "package": "E:\/repo\/opencode-team\/plugin\/opencode-team"\n    \}/)
  assert.doesNotMatch(plan.text!, new RegExp(`"${NPM_PLUGIN.replace("/", "\\/")}"`))
})

test("已指向本仓库时不产生变更", () => {
  const text = `{ "plugins": [ ${JSON.stringify(localEntry(repo))} ] }`
  assert.equal(planConfig(text, repo).status, "unchanged")
})

test("npm 项与本地项并存时报冲突", () => {
  const text = `{ "plugins": [ "${NPM_PLUGIN}", ${JSON.stringify(localEntry(repo))} ] }`
  const plan = planConfig(text, repo)
  assert.equal(plan.status, "conflict")
  assert.ok(plan.issues.length > 0)
})

test("出现旧包时报冲突", () => {
  const text = `{ "plugins": [ "${LEGACY_PLUGIN}" ] }`
  assert.equal(planConfig(text, repo).status, "conflict")
})

test("package 指向仓库根时报冲突并给出正确路径", () => {
  const text = `{ "plugins": [ { "package": "E:/repo/opencode-team" } ] }`
  const plan = planConfig(text, repo)
  assert.equal(plan.status, "conflict")
  assert.ok(plan.issues.some((issue) => issue.includes("plugin/opencode-team")))
})

test("没有 plugins 时追加数组", () => {
  const plan = planConfig(`{ "lsp": true }`, repo)
  assert.equal(plan.status, "change")
  assert.doesNotThrow(() => JSON.parse(plan.text!))
  assert.deepEqual(JSON.parse(plan.text!).plugins, [localEntry(repo)])
})

test("Windows 风格仓库路径被规范化为正斜杠", () => {
  assert.equal(localEntry("E:\\repo\\opencode-team").package, "E:/repo/opencode-team/plugin/opencode-team")
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test tests/dev-prepare.test.ts`
Expected: FAIL（`dev-prepare.mjs` 不存在或导出缺失）。

- [ ] **Step 3: 实现扫描器与 `planConfig`**

在 `scripts/dev-prepare.mjs` 实现：

- `scan(text)`：单遍字符串扫描，识别字符串边界与 `\` 转义，返回去掉注释的位置信息，供后续定位使用；不重新序列化文件。
- `pluginsRange(text)`：找到顶层 `"plugins"` 键后的 `[` 与其配对 `]`，返回 `[start, end]`；找不到返回 `undefined`。
- `planConfig` 按上表规则分支；替换时沿用被替换元素所在行的缩进，对象写成多行。
- 冲突判定顺序：旧包 → npm 与本地并存 → `package` 指向仓库根 → 其他本地路径只记 `notes` 不改写。

- [ ] **Step 4: 运行测试确认通过**

Run: `node --test tests/dev-prepare.test.ts`
Expected: PASS，7 项全过。

- [ ] **Step 5: 提交**

```bash
git add scripts/dev-prepare.mjs tests/dev-prepare.test.ts
git commit -m "feat: 新增开发前准备的配置变更规划"
```

---

### Task 2: CLI、备份与产物新鲜度

**Files:**
- Modify: `scripts/dev-prepare.mjs`
- Modify: `tests/dev-prepare.test.ts`
- Modify: `package.json`（`scripts` 增加 `"dev:prepare": "node scripts/dev-prepare.mjs"`）

**Interfaces:**
- Consumes: Task 1 的 `planConfig`、`localEntry`。
- Produces:
  - `globalConfigCandidates(home: string, xdgConfigHome?: string): string[]` — 依次返回 `$XDG_CONFIG_HOME/opencode/opencode.json(c)`、`~/.config/opencode/opencode.json(c)`；`opencode.json` 优先于 `.jsonc`；若存在 `OPENCODE_CONFIG` 环境变量则置于首位。
  - `artifactState(input: { bundleMtime: number | undefined, sourceMtimes: number[] }): { stale: boolean }` — 无产物或源码更新时 `stale: true`。

- [ ] **Step 1: 写失败测试**

追加：

```ts
test("缺少产物时判定为需要构建", () => {
  assert.equal(artifactState({ bundleMtime: undefined, sourceMtimes: [1] }).stale, true)
})

test("源码比产物新时判定为需要构建", () => {
  assert.equal(artifactState({ bundleMtime: 10, sourceMtimes: [11] }).stale, true)
})

test("产物不旧于源码时不需要构建", () => {
  assert.equal(artifactState({ bundleMtime: 10, sourceMtimes: [9, 10] }).stale, false)
})

test("配置候选按 XDG 优先，且 json 先于 jsonc", () => {
  const list = globalConfigCandidates("/home/u", "/custom")
  assert.equal(list[0], "/custom/opencode/opencode.json")
  assert.ok(list.indexOf("/custom/opencode/opencode.jsonc") < list.indexOf("/home/u/.config/opencode/opencode.json"))
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test tests/dev-prepare.test.ts`
Expected: FAIL（`artifactState` / `globalConfigCandidates` 未导出）。

- [ ] **Step 3: 实现 CLI**

`scripts/dev-prepare.mjs` 增加：

- 参数：`--check`（只报告）、`--no-build`、`--verify`、`--json`。
- 主流程：定位配置（不存在则按空配置创建，父目录一并创建）→ `planConfig` → `conflict` 打印 `issues` 并 `exit 1` → `change` 时写 `<配置>.bak` 再写新内容 → 计算 GUI 产物新鲜度并调用 `node scripts/build-gui.mjs`（`spawnSync`，失败 `exit 1`）→ `--verify` 时依次跑 `npm run typecheck` 与 `node --test`。
- 正常结束打印：配置路径、是否改写、产物状态、`需要完全重启客户端才能加载本地插件`。
- `--check` 不写盘、不构建，只打印将要发生的变更。

- [ ] **Step 4: 运行测试与手动冒烟**

```bash
node --test tests/dev-prepare.test.ts
node scripts/dev-prepare.mjs --check
```

Expected: 测试全过；`--check` 输出当前配置已就绪且不改写任何文件（`git status` 无变化，配置文件 mtime 不变）。

- [ ] **Step 5: 提交**

```bash
git add scripts/dev-prepare.mjs tests/dev-prepare.test.ts package.json
git commit -m "feat: 开发前准备支持检查、备份与产物构建"
```

---

### Task 3: 文档与入口

**Files:**
- Modify: `CONTRIBUTING.md`（新增「开发前准备」小节，`#本地调试` 开头指向它）
- Modify: `AGENTS.md`（工作流程第 1 步前加一行入口）
- Modify: `README.md`（FAQ 中"本地目录需先构建 GUI"改为运行 `npm run dev:prepare`）
- Modify: `CHANGELOG.md`（`[Unreleased]` 的 `### Added`）

- [ ] **Step 1: 更新 CONTRIBUTING**

在「环境」之后新增小节，写明：命令、四个步骤（定位配置 / 冲突检查 / 改写并备份 / 构建与提示）、开关、回滚方式（用 `.bak` 覆盖回去）、改完必须完全重启客户端。`## 本地调试` 首句加「先运行 `npm run dev:prepare`」。

- [ ] **Step 2: 更新 AGENTS 与 README**

`AGENTS.md#工作流程` 第 1 步前加：「开发前准备：`npm run dev:prepare`（或 `--check` 预览）；它把全局配置指向本仓库并刷新 GUI 产物。」
README 的 FAQ 行改为「本地目录先运行 `npm run dev:prepare`」。

- [ ] **Step 3: 更新 CHANGELOG**

`## [Unreleased]` 下加 `### Added`：`新增 npm run dev:prepare，一键把全局配置指向本仓库本地插件、按需重建 Desktop 产物并提示重启。`

- [ ] **Step 4: 全量验证**

```bash
npm run typecheck
npm run check:prompts
npm run build:tui
npm run build:gui
node --test
node scripts/changelog.mjs check
npm run bundle:check
npm pack --dry-run
git diff --check
```

Expected: 全部退出码 0；`node --test` 无失败；`git diff --check` 无输出。

- [ ] **Step 5: 提交**

```bash
git add CONTRIBUTING.md AGENTS.md README.md CHANGELOG.md
git commit -m "docs: 记录 npm run dev:prepare 开发前准备流程"
```

---

## Self-Review

- 方案 A 的四个步骤分别落在 Task 1/2；文档与入口落在 Task 3。
- 接口名在任务间一致：`planConfig`、`localEntry`、`artifactState`、`globalConfigCandidates`。
- Review Focus 的五个风险均有对应测试或验证步骤（Task 1 的 7 个用例、Task 2 的产物用例与 `--check` 冒烟）。
- 未覆盖：真实客户端重启与 Desktop 渲染，仍由用户人工验收。
