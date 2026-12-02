import fs from "node:fs"
import path from "node:path"
import { spawnSync } from "node:child_process"

import { localEntry, planConfig, toPosix } from "./plugin-config.mjs"

// 纯函数放在 plugin-config 里，prepare 与 cleanup 共用；这里保留导出方便测试与外部调用。
export { LEGACY_PLUGIN, NPM_PLUGIN, localEntry, planConfig } from "./plugin-config.mjs"

export function artifactState({ bundleMtime, sourceMtimes }) {
  if (typeof bundleMtime !== "number") return { stale: true }
  return { stale: sourceMtimes.some((time) => time > bundleMtime) }
}

export function globalConfigCandidates(home, xdgConfigHome) {
  const roots = []
  if (xdgConfigHome) roots.push(xdgConfigHome)
  roots.push(path.join(home, ".config"))
  const candidates = []
  for (const root of roots) {
    candidates.push(toPosix(path.join(root, "opencode", "opencode.json")))
    candidates.push(toPosix(path.join(root, "opencode", "opencode.jsonc")))
  }
  return candidates
}

const repoRoot = path.resolve(import.meta.dirname, "..")

function walkSources(directory) {
  if (!fs.existsSync(directory)) return []
  const files = []
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name)
    if (entry.isDirectory()) files.push(...walkSources(full))
    else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full)
  }
  return files
}

function resolveConfigPath() {
  const override = process.env.OPENCODE_CONFIG
  if (override) return toPosix(override)
  const home = process.env.USERPROFILE ?? process.env.HOME ?? ""
  const candidates = globalConfigCandidates(home, process.env.XDG_CONFIG_HOME)
  for (const candidate of candidates) if (fs.existsSync(candidate)) return candidate
  return candidates[0]
}

function printJson(value) {
  console.log(JSON.stringify(value, null, 2))
}

function main() {
  const argv = new Set(process.argv.slice(2))
  const checkOnly = argv.has("--check")
  const skipBuild = argv.has("--no-build")
  const verifyAll = argv.has("--verify")
  const asJson = argv.has("--json")

  const configPath = resolveConfigPath()
  const existing = fs.existsSync(configPath) ? fs.readFileSync(configPath, "utf8") : ""
  const plan = planConfig(existing, repoRoot)

  const sourceFiles = [
    ...walkSources(path.join(repoRoot, "plugin", "opencode-team", "gui")),
    path.join(repoRoot, "plugin", "opencode-team", "gui-experimental.tsx"),
    path.join(repoRoot, "vite.gui.config.ts"),
  ]
  const bundlePath = path.join(repoRoot, "dist", "gui-experimental.cjs")
  const stale = artifactState({
    bundleMtime: fs.existsSync(bundlePath) ? fs.statSync(bundlePath).mtimeMs : undefined,
    sourceMtimes: sourceFiles.map((file) => fs.statSync(file).mtimeMs),
  }).stale

  if (plan.status === "conflict") {
    if (asJson) printJson({ ok: false, configPath, status: plan.status, issues: plan.issues })
    else for (const issue of plan.issues) console.error(`✖ ${issue}`)
    process.exit(1)
  }

  // 先构建再写配置：构建失败时不留下“配置已切换但产物不可用”的半完成状态。
  let built = false
  if (!checkOnly && !skipBuild && stale) {
    const result = spawnSync(process.execPath, [path.join(repoRoot, "scripts", "build-gui.mjs")], {
      cwd: repoRoot,
      stdio: asJson ? ["ignore", 2, 2] : "inherit",
    })
    if (result.status !== 0) {
      if (asJson) printJson({ ok: false, configPath, status: plan.status, error: "Desktop GUI 构建失败" })
      else console.error("✖ Desktop GUI 构建失败，开发前准备未完成（配置未修改）")
      process.exit(1)
    }
    built = true
  }

  let written = false
  if (plan.status === "change" && !checkOnly) {
    fs.mkdirSync(path.dirname(configPath), { recursive: true })
    if (existing !== "") fs.copyFileSync(configPath, `${configPath}.bak`)
    fs.writeFileSync(configPath, plan.text, "utf8")
    written = true
  }

  if (verifyAll) {
    const commands = [
      ["npm", ["run", "typecheck"]],
      [process.execPath, ["--test"]],
    ]
    for (const [command, args] of commands) {
      const result = spawnSync(command, args, {
        cwd: repoRoot,
        stdio: asJson ? ["ignore", 2, 2] : "inherit",
        shell: process.platform === "win32",
      })
      if (result.status !== 0) {
        if (asJson) printJson({ ok: false, configPath, status: plan.status, written, built, error: `${command} ${args.join(" ")} 失败` })
        else console.error(`✖ 验证失败：${command} ${args.join(" ")}`)
        process.exit(1)
      }
    }
  }

  if (asJson) {
    printJson({ ok: true, configPath, status: plan.status, written, built, stale, notes: plan.notes })
    return
  }

  console.log("开发前准备")
  console.log(`  配置：${configPath}`)
  console.log(
    `  插件：${plan.status === "unchanged" ? "已指向本地目录" : written ? "已改为本地目录（原文件已备份为 .bak）" : "待改写（--check 未写入）"}`,
  )
  console.log(`  产物：${stale ? (built ? "已重建 Desktop GUI" : "需要重建") : "已是最新"}`)
  for (const note of plan.notes) console.log(`  提示：${note}`)
  console.log("  下一步：完全退出并重启客户端，本地插件才会生效")
}

if (process.argv[1] && path.resolve(process.argv[1]).toLowerCase() === import.meta.filename.toLowerCase()) main()
