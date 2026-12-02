import { copyFileSync, mkdirSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { defineConfig, type Plugin } from "vite"
import { gui } from "@opencode/plugin/gui/vite"

const root = fileURLToPath(new URL(".", import.meta.url))
const bundle = path.join(root, "dist", "gui-experimental.cjs")
const localBundle = path.join(root, "plugin", "opencode-team", "gui-experimental.cjs")

// 本地目录没有 package.json exports 时，宿主按回退规则读取目录根的 gui-experimental.cjs；
// npm 包仍通过根 package.json 的 ./gui-experimental 读取 dist 产物。
function localFallbackBundle(): Plugin {
  return {
    name: "opencode-team:local-gui-fallback",
    writeBundle() {
      mkdirSync(path.dirname(localBundle), { recursive: true })
      copyFileSync(bundle, localBundle)
    },
  }
}

export default defineConfig({
  esbuild: { jsx: "automatic" },
  plugins: [
    gui({
      entry: "plugin/opencode-team/gui-experimental.tsx",
      outFile: "dist/gui-experimental.cjs",
    }),
    localFallbackBundle(),
  ],
})
