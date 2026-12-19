import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"))

function check(condition, message) {
  if (!condition) throw new Error(`GUI 插件契约检查失败：${message}`)
}

function parseManifest(text) {
  const values = {}
  const lists = {}
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (line === "" || line.startsWith("#") || line.startsWith("[")) continue
    const match = /^([A-Za-z0-9_-]+)\s*=\s*(.+)$/.exec(line)
    if (match === null) continue
    const [, key, value] = match
    if (value.startsWith("[") && value.endsWith("]")) {
      lists[key] = [...value.matchAll(/"([^"]*)"/g)].map((entry) => entry[1])
    } else if (value.startsWith('"') && value.endsWith('"')) {
      values[key] = JSON.parse(value)
    }
  }
  return { values, lists }
}

function allowed(relative) {
  if (relative === "plugin.toml" || relative === "tsconfig.json") return true
  if (relative.startsWith("icons/") && relative.endsWith(".svg")) return true
  return /\.(?:js|jsx|ts|tsx|json|html|css|wgsl)$/.test(relative)
}

function scan(dir, relative, out) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue
    const rel = relative === "" ? entry.name : `${relative}/${entry.name}`
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      scan(full, rel, out)
      continue
    }
    if (!entry.isFile()) continue
    check(allowed(rel), `GUI 插件目录包含宿主不会加载的文件：${rel}`)
    const size = statSync(full).size
    check(size <= 2 * 1024 * 1024, `GUI 插件单文件超过 2 MiB：${rel}`)
    out.push({ path: rel, size })
  }
}

check(typeof pkg.exports?.["./gui-experimental"] === "string", "缺少 ./gui-experimental 导出")
const target = pkg.exports["./gui-experimental"]
check(target.endsWith("/plugin.toml") || target === "plugin.toml", `./gui-experimental 必须直接指向 plugin.toml，实际为：${target}`)
const manifestPath = path.resolve(root, target)
check(existsSync(manifestPath), `./gui-experimental 指向的清单不存在：${target}`)
const guiDir = path.dirname(manifestPath)

const manifestText = readFileSync(manifestPath, "utf8")
const { values, lists } = parseManifest(manifestText)
for (const key of ["id", "name", "version", "contract", "entry"]) {
  check(typeof values[key] === "string" && values[key] !== "", `plugin.toml 缺少 ${key}`)
}
check(/^[a-z][a-z0-9-]{0,63}$/.test(values.id), `plugin.toml id 非法：${values.id}`)
check(/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(values.version), `plugin.toml version 不是 semver：${values.version}`)
check(values.version === pkg.version, `plugin.toml version（${values.version}）必须与 package.json（${pkg.version}）一致`)
check(/^1\.\d+$/.test(values.contract), `plugin.toml contract 应为 1.x，实际为：${values.contract}`)
check(!values.entry.includes("..") && !path.isAbsolute(values.entry), `plugin.toml entry 必须是插件目录内的相对路径：${values.entry}`)
check(existsSync(path.join(guiDir, values.entry)), `plugin.toml entry 不存在：${values.entry}`)
const capabilities = lists.capabilities ?? []
check(
  capabilities.includes("server-rpc") || capabilities.includes("server-write"),
  "GUI 调用服务端团队 RPC，plugin.toml 必须声明 server-rpc（或 server-write）能力",
)

const files = []
scan(guiDir, "", files)
const total = files.reduce((sum, file) => sum + file.size, 0)
check(total <= 5 * 1024 * 1024, "GUI 插件目录总大小超过约 5 MiB 限制")
for (const forbidden of ["gui-experimental.tsx", "gui-experimental.cjs"]) {
  check(!existsSync(path.join(guiDir, forbidden)), `GUI 目录不应包含旧入口：${forbidden}`)
}
check(!existsSync(path.join(root, "plugin", "opencode-team", "gui-experimental.cjs")), "本地回退 .cjs 已不再支持")

const localPackagePath = path.join(root, "plugin", "opencode-team", "package.json")
check(existsSync(localPackagePath), "缺少本地目录 package.json，本地调试无法解析 Server/TUI/GUI 入口")
const localPkg = JSON.parse(readFileSync(localPackagePath, "utf8"))
const localExports = {
  ".": "./index.ts",
  "./server": "./index.ts",
  "./tui": "./tui.ts",
  "./rpc": "./rpc.ts",
  "./gui-experimental": "./gui/plugin.toml",
}
for (const [key, target] of Object.entries(localExports)) {
  check(
    localPkg.exports?.[key] === target,
    `本地目录 package.json 的 ${key} 必须指向 ${target}`,
  )
  check(
    existsSync(path.resolve(path.dirname(localPackagePath), target)),
    `本地目录 package.json 的 ${key} 目标不存在：${target}`,
  )
}

check(
  Array.isArray(pkg.files) && pkg.files.some((pattern) => pattern.includes("plugin/opencode-team/gui")),
  "package.json files 必须收录 GUI 插件目录",
)
check(pkg.main === "./plugin/opencode-team/index.ts", "main 必须保持 Server 源码入口")
check(pkg.exports?.["./tui"] === "./dist/tui.js", "./tui 必须保持预编译 TUI")

process.stdout.write(
  `GUI 插件检查通过：${target}（contract ${values.contract}，${files.length} 个文件，${total} 字节）\n`,
)
