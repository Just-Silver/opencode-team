import path from "node:path"
import { build } from "vite"

const root = path.resolve(import.meta.dirname, "..")
const watch = process.argv.includes("--watch")

await build({
  root,
  configFile: path.join(root, "vite.gui.config.ts"),
  logLevel: "info",
  ...(watch ? { build: { watch: {} } } : {}),
})
