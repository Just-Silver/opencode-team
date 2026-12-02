import assert from "node:assert/strict"
import { test } from "node:test"
import { NPM_PLUGIN, localEntry, planRestore } from "../scripts/plugin-config.mjs"

const repo = "E:/repo/opencode-team"

test("本地目录项被换回 npm 包，其他插件与注释不变", () => {
  const text = `{
  // 保留注释
  "plugins": [
    "@justsilver/opencode-providers",
    ${JSON.stringify(localEntry(repo))}
  ]
}
`
  const plan = planRestore(text, repo)
  assert.equal(plan.status, "change")
  assert.ok(plan.text.includes("// 保留注释"))
  assert.ok(plan.text.includes(`"${NPM_PLUGIN}"`))
  assert.equal(plan.text.includes("plugin/opencode-team"), false)
  const parsed = JSON.parse(plan.text.replace(/\/\/.*$/gm, ""))
  assert.deepEqual(parsed.plugins, ["@justsilver/opencode-providers", NPM_PLUGIN])
})

test("已经是 npm 项时不产生变更", () => {
  assert.equal(planRestore(`{ "plugins": [ "${NPM_PLUGIN}" ] }`, repo).status, "unchanged")
})

test("npm 与本地项并存时报冲突", () => {
  const text = `{ "plugins": [ "${NPM_PLUGIN}", ${JSON.stringify(localEntry(repo))} ] }`
  const plan = planRestore(text, repo)
  assert.equal(plan.status, "conflict")
  assert.ok(plan.issues.length > 0)
})

test("没有 plugins 时保持原样", () => {
  assert.equal(planRestore(`{ "lsp": true }`, repo).status, "unchanged")
})

test("指向仓库根的本地项也会换回 npm", () => {
  const plan = planRestore(`{ "plugins": [ { "package": "E:/repo/opencode-team" } ] }`, repo)
  assert.equal(plan.status, "change")
  assert.deepEqual(JSON.parse(plan.text).plugins, [NPM_PLUGIN])
})

test("其他本地插件路径保持不变", () => {
  const text = `{ "plugins": [ { "package": "D:/other/opencode-team/plugin/opencode-team" } ] }`
  assert.equal(planRestore(text, repo).status, "unchanged")
})
