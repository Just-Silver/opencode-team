import fs from "node:fs"
import path from "node:path"

import { globalConfigCandidates } from "./dev-prepare.mjs"
import { planRestore, toPosix } from "./plugin-config.mjs"

const repoRoot = path.resolve(import.meta.dirname, "..")

function resolveConfigPath() {
  const override = process.env.OPENCODE_CONFIG
  if (override) return toPosix(override)
  const home = process.env.USERPROFILE ?? process.env.HOME ?? ""
  const candidates = globalConfigCandidates(home, process.env.XDG_CONFIG_HOME)
  for (const candidate of candidates) if (fs.existsSync(candidate)) return candidate
  return candidates[0]
}

function removePluginCache() {
  const home = process.env.USERPROFILE ?? process.env.HOME ?? ""
  if (!home) return { dir: "", removed: [] }
  const dir = path.join(home, ".cache", "opencode", "npm", "@justsilver")
  if (!fs.existsSync(dir)) return { dir, removed: [] }
  const removed = []
  for (const name of fs.readdirSync(dir)) {
    if (name === "opencode-team" || name.startsWith("opencode-team@")) {
      fs.rmSync(path.join(dir, name), { recursive: true, force: true })
      removed.push(name)
    }
  }
  return { dir, removed }
}

function printJson(value) {
  console.log(JSON.stringify(value, null, 2))
}

function main() {
  const argv = new Set(process.argv.slice(2))
  const checkOnly = argv.has("--check")
  const asJson = argv.has("--json")

  const configPath = resolveConfigPath()
  const existing = fs.existsSync(configPath) ? fs.readFileSync(configPath, "utf8") : ""
  const plan = planRestore(existing, repoRoot)

  if (plan.status === "conflict") {
    if (asJson) printJson({ ok: false, configPath, status: plan.status, issues: plan.issues })
    else for (const issue of plan.issues) console.error(`✖ ${issue}`)
    process.exit(1)
  }

  let written = false
  if (plan.status === "change" && !checkOnly) {
    if (existing !== "") fs.copyFileSync(configPath, `${configPath}.bak`)
    fs.writeFileSync(configPath, plan.text, "utf8")
    written = true
  }

  const { dir: cacheDir, removed } = checkOnly ? { dir: "", removed: [] } : removePluginCache()

  if (asJson) {
    printJson({
      ok: true,
      configPath,
      status: plan.status,
      written,
      cacheDir,
      removed,
      notes: plan.notes,
    })
    return
  }

  console.log("开发后收尾")
  console.log(`  配置：${configPath}`)
  console.log(
    `  插件：${plan.status === "unchanged" ? "已指向 npm 包" : written ? "已改回 npm 包（原文件已备份为 .bak）" : "待改写（--check 未写入）"}`,
  )
  console.log(
    `  缓存：${removed.length > 0 ? `已删除 ${removed.join("、")}` : plan.status === "unchanged" && !checkOnly ? "没有可删除的插件缓存" : "未处理"}`,
  )
  for (const note of plan.notes) console.log(`  提示：${note}`)
  console.log("  下一步：完全退出并重启客户端，改为加载 npm 版本")
}

if (process.argv[1] && path.resolve(process.argv[1]).toLowerCase() === import.meta.filename.toLowerCase()) main()
