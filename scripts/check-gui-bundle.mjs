import { spawnSync } from "node:child_process"
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { isBuiltin } from "node:module"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const dist = path.join(root, "dist")
const bundlePath = path.join(dist, "gui-experimental.cjs")
const localPath = path.join(root, "plugin", "opencode-team", "gui-experimental.cjs")
const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"))

// GUI 宿主公开运行时契约（SDK 2.4.3）；不读取 @opencode/plugin 的内部文件。
const hosted = new Set([
  "effect",
  "@opencode/plugin/gui",
  "@opencode/plugin/gui/main",
  "@opencode/plugin/rpc",
  "@opencode/schema/rpc",
  "@opencode/client",
  "@opencode/client/effect",
  "solid-js",
  "solid-js/web",
  "solid-js/store",
  "@opencode/plugin/gui/file",
  "@opencode/plugin/gui/review",
  "@opencode/plugin/gui/browser",
  "@opencode/client/solid",
])

function check(condition, message) {
  if (!condition) throw new Error(`GUI 发布契约检查失败：${message}`)
}

function packedFiles() {
  const windows = process.platform === "win32"
  const result = spawnSync(
    windows ? process.env.ComSpec ?? "cmd.exe" : "npm",
    windows ? ["/d", "/s", "/c", "npm pack --dry-run --json --ignore-scripts"] : ["pack", "--dry-run", "--json", "--ignore-scripts"],
    { cwd: root, encoding: "utf8" },
  )
  if (result.status !== 0) throw new Error(`npm pack --dry-run 失败：${result.stderr || result.stdout}`)
  const report = JSON.parse(result.stdout)
  const entry = Array.isArray(report) ? report[0] : report
  check(Array.isArray(entry?.files), "npm pack --dry-run 未返回文件清单")
  return entry.files.map((file) => file.path)
}

check(pkg.exports?.["./gui-experimental"] === "./dist/gui-experimental.cjs", "./gui-experimental 必须指向 ./dist/gui-experimental.cjs")
check(typeof pkg.scripts?.["build:gui"] === "string", "缺少 build:gui 脚本")
check(/scripts\/build-gui\.mjs|build:gui/.test(pkg.scripts?.prepack ?? ""), "prepack 必须先构建 GUI")
check(pkg.main === "./plugin/opencode-team/index.ts", "main 必须保持 Server 源码入口")
check(pkg.exports?.["./tui"] === "./dist/tui.js", "./tui 必须保持预编译 TUI")

check(existsSync(bundlePath), `缺少 ${path.relative(root, bundlePath)}`)
const code = readFileSync(bundlePath, "utf8")
check(code.length > 0, "GUI bundle 为空")
check(!/(^|\n)\s*(?:import|export)\s+(?:[\w*{]|default)/m.test(code), "GUI bundle 必须是 CommonJS，不能残留 ESM 语句")
check(!/\bimport\s*\(/.test(code), "GUI bundle 必须内联动态 import，不能有第二个 chunk")
check(/exports\.default|module\.exports/.test(code), "GUI bundle 必须暴露 CommonJS default 导出")

const required = new Set([...code.matchAll(/\brequire\(\s*["']([^"']+)["']\s*\)/g)].map((match) => match[1]))
for (const name of required) {
  check(hosted.has(name) || name === "electron" || isBuiltin(name), `GUI bundle 依赖了宿主未提供的模块：${name}`)
}

const artifacts = readdirSync(dist).filter((file) => file.startsWith("gui-experimental."))
check(artifacts.length === 1 && artifacts[0] === "gui-experimental.cjs", `dist 中只能有一个 GUI bundle，实际为：${artifacts.join(", ") || "无"}`)
check(existsSync(localPath), `缺少本地回退 bundle ${path.relative(root, localPath)}`)
check(readFileSync(localPath).equals(readFileSync(bundlePath)), "本地回退 bundle 与 dist bundle 不一致")

const packed = packedFiles()
check(packed.includes("dist/gui-experimental.cjs"), "npm 包必须包含 dist/gui-experimental.cjs")
check(!packed.includes("plugin/opencode-team/gui-experimental.cjs"), "本地回退 bundle 不应进入 npm 包")

process.stdout.write(`GUI bundle 检查通过：dist/gui-experimental.cjs（宿主模块 ${required.size} 个，npm 包已收录）\n`)
