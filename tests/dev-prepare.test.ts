import assert from "node:assert/strict"
import { test } from "node:test"
import {
  LEGACY_PLUGIN,
  NPM_PLUGIN,
  artifactState,
  globalConfigCandidates,
  localEntry,
  planConfig,
} from "../scripts/dev-prepare.mjs"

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
  assert.match(plan.text, /\/\/ 保留我/)
  assert.ok(
    plan.text.includes(
      '    {\n      "package": "E:/repo/opencode-team/plugin/opencode-team"\n    }',
    ),
  )
  assert.equal(plan.text.includes(NPM_PLUGIN), false)
})

test("已指向本仓库时不产生变更", () => {
  const text = `{ "plugins": [ ${JSON.stringify(localEntry(repo))} ] }`
  const plan = planConfig(text, repo)
  assert.equal(plan.status, "unchanged")
  assert.equal(plan.text, undefined)
})

test("npm 项与本地项并存时报冲突", () => {
  const text = `{ "plugins": [ "${NPM_PLUGIN}", ${JSON.stringify(localEntry(repo))} ] }`
  const plan = planConfig(text, repo)
  assert.equal(plan.status, "conflict")
  assert.ok(plan.issues.length > 0)
})

test("出现旧包时报冲突", () => {
  const text = `{ "plugins": [ "${LEGACY_PLUGIN}" ] }`
  const plan = planConfig(text, repo)
  assert.equal(plan.status, "conflict")
  assert.ok(plan.issues.some((issue) => issue.includes(LEGACY_PLUGIN)))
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
  const parsed = JSON.parse(plan.text)
  assert.deepEqual(parsed.plugins, [localEntry(repo)])
  assert.equal(parsed.lsp, true)
})

test("Windows 风格仓库路径被规范化为正斜杠", () => {
  assert.equal(
    localEntry("E:\\repo\\opencode-team").package,
    "E:/repo/opencode-team/plugin/opencode-team",
  )
})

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

test("已有其他插件时把本地项追加进原数组，不生成重复键", () => {
  const text = `{\n  "plugins": ["@justsilver/opencode-providers"]\n}`
  const plan = planConfig(text, repo)
  assert.equal(plan.status, "change")
  assert.equal(plan.text.match(/"plugins"/g).length, 1)
  assert.deepEqual(JSON.parse(plan.text).plugins, ["@justsilver/opencode-providers", localEntry(repo)])
})

test("追加后的配置再次执行保持幂等", () => {
  const first = planConfig(`{ "plugins": ["@justsilver/opencode-providers"] }`, repo)
  assert.equal(first.status, "change")
  assert.equal(planConfig(first.text, repo).status, "unchanged")
})

test("空数组追加后只保留本地项", () => {
  const plan = planConfig(`{ "plugins": [] }`, repo)
  assert.equal(plan.status, "change")
  assert.deepEqual(JSON.parse(plan.text).plugins, [localEntry(repo)])
})

test("plugins 里有非法条目时报冲突", () => {
  assert.equal(planConfig(`{ "plugins": [1] }`, repo).status, "conflict")
})

test("重复 plugins 键时报冲突", () => {
  assert.equal(planConfig(`{ "plugins": [], "plugins": [] }`, repo).status, "conflict")
})

test("数组缺闭合时安全报冲突而不是挂起", () => {
  assert.equal(planConfig(`{ "plugins": [ { "a": 1 ]`, repo).status, "conflict")
})

test("最后一个属性带行注释时仍能追加", () => {
  const plan = planConfig(`{\n  "lsp": true // 说明\n}`, repo)
  assert.equal(plan.status, "change")
  assert.ok(plan.text.includes("// 说明"))
  assert.equal(plan.text.match(/"plugins"/g).length, 1)
  const parsed = JSON.parse(plan.text.replace(/\/\/.*$/gm, ""))
  assert.deepEqual(parsed.plugins, [localEntry(repo)])
  assert.equal(parsed.lsp, true)
})

test("嵌套 options.package 不影响本地项判断", () => {
  const text = `{ "plugins": [ { "options": { "package": ${JSON.stringify(localEntry(repo).package)} }, "package": "@other/plugin" } ] }`
  const plan = planConfig(text, repo)
  assert.equal(plan.status, "change")
  assert.deepEqual(JSON.parse(plan.text).plugins.at(-1), localEntry(repo))
})
