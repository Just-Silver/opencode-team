export const NPM_PLUGIN = "@justsilver/opencode-team"
export const LEGACY_PLUGIN = "@justsilver/opencode-subagent-model"

const LOCAL_SUFFIX = "plugin/opencode-team"

export function toPosix(value) {
  return value.replace(/\\/g, "/").replace(/\/+$/, "")
}

function normalizePath(value) {
  const posix = toPosix(value).replace(/\/{2,}/g, "/")
  return process.platform === "win32" ? posix.toLowerCase() : posix
}

function samePath(a, b) {
  return normalizePath(a) === normalizePath(b)
}

export function localEntry(repoRoot) {
  return { package: `${toPosix(repoRoot)}/${LOCAL_SUFFIX}` }
}

function skipString(text, index) {
  let i = index + 1
  while (i < text.length) {
    if (text[i] === "\\") {
      i += 2
      continue
    }
    if (text[i] === '"') return i + 1
    i++
  }
  return i
}

function skipTrivia(text, index) {
  let i = index
  while (i < text.length) {
    const c = text[i]
    if (/\s/.test(c)) {
      i++
      continue
    }
    if (c === "/" && text[i + 1] === "/") {
      const newline = text.indexOf("\n", i)
      i = newline === -1 ? text.length : newline + 1
      continue
    }
    if (c === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2)
      i = end === -1 ? text.length : end + 2
      continue
    }
    break
  }
  return i
}

function matchBracket(text, openIndex) {
  const open = text[openIndex]
  const close = open === "[" ? "]" : "}"
  let depth = 0
  let i = openIndex
  while (i < text.length) {
    const c = text[i]
    if (c === '"') {
      i = skipString(text, i)
      continue
    }
    if (c === "/" && (text[i + 1] === "/" || text[i + 1] === "*")) {
      i = skipTrivia(text, i)
      continue
    }
    if (c === open) depth++
    else if (c === close) {
      depth--
      if (depth === 0) return i
    }
    i++
  }
  return -1
}

function findKeyValueStart(text, key) {
  let i = 0
  let depth = 0
  while (i < text.length) {
    const c = text[i]
    if (c === '"') {
      const end = skipString(text, i)
      if (depth === 1 && text.slice(i, end) === `"${key}"`) {
        const after = skipTrivia(text, end)
        if (text[after] === ":") return after + 1
      }
      i = end
      continue
    }
    if (c === "/" && (text[i + 1] === "/" || text[i + 1] === "*")) {
      i = skipTrivia(text, i)
      continue
    }
    if (c === "{" || c === "[") depth++
    else if (c === "}" || c === "]") depth--
    i++
  }
  return -1
}

function countKey(text, key) {
  let i = 0
  let depth = 0
  let count = 0
  while (i < text.length) {
    const c = text[i]
    if (c === '"') {
      const end = skipString(text, i)
      if (depth === 1 && text.slice(i, end) === `"${key}"`) {
        const after = skipTrivia(text, end)
        if (text[after] === ":") count++
      }
      i = end
      continue
    }
    if (c === "/" && (text[i + 1] === "/" || text[i + 1] === "*")) {
      i = skipTrivia(text, i)
      continue
    }
    if (c === "{" || c === "[") depth++
    else if (c === "}" || c === "]") depth--
    i++
  }
  return count
}

function arrayElements(text, openIndex, closeIndex) {
  const elements = []
  let i = openIndex + 1
  while (i < closeIndex) {
    i = skipTrivia(text, i)
    if (i >= closeIndex) break
    if (text[i] === ",") {
      i++
      continue
    }
    const start = i
    if (text[i] === '"') i = skipString(text, i)
    else if (text[i] === "{" || text[i] === "[") {
      const end = matchBracket(text, i)
      // 畸形输入下不能把 -1 当成下标继续，否则会回到文件开头死循环。
      if (end === -1) return undefined
      i = end + 1
    } else while (i < closeIndex && text[i] !== ",") i++
    elements.push({ start, end: i, raw: text.slice(start, i).trim() })
  }
  return elements
}

function stringValue(raw) {
  if (!raw.startsWith('"')) return undefined
  try {
    const value = JSON.parse(raw)
    return typeof value === "string" ? value : undefined
  } catch {
    return undefined
  }
}

function objectPackage(raw) {
  if (!raw.startsWith("{")) return undefined
  const valueStart = findKeyValueStart(raw, "package")
  if (valueStart === -1) return undefined
  const quote = skipTrivia(raw, valueStart)
  if (raw[quote] !== '"') return undefined
  return stringValue(raw.slice(quote, skipString(raw, quote)))
}

function indentOf(text, index) {
  const lineStart = text.lastIndexOf("\n", index - 1) + 1
  const prefix = text.slice(lineStart, index)
  return /^[ \t]*$/.test(prefix) ? prefix : ""
}

function entryText(entry, indent) {
  return `{\n${indent}  "package": ${JSON.stringify(entry.package)}\n${indent}}`
}

function defaultConfig(entry) {
  const indent = "  "
  const elementIndent = `${indent}${indent}`
  return `{\n${indent}"$schema": "https://opencode.ai/config.json",\n${indent}"plugins": [\n${elementIndent}${entryText(entry, elementIndent)}\n${indent}]\n}\n`
}

function lastSignificantEnd(text, end) {
  let i = 0
  let last = 0
  while (i < end) {
    const c = text[i]
    if (c === '"') {
      const after = skipString(text, i)
      last = after
      i = after
      continue
    }
    if (c === "/" && text[i + 1] === "/") {
      const newline = text.indexOf("\n", i)
      i = newline === -1 || newline > end ? end : newline
      continue
    }
    if (c === "/" && text[i + 1] === "*") {
      const closing = text.indexOf("*/", i + 2)
      i = closing === -1 || closing > end ? end : closing + 2
      continue
    }
    if (!/\s/.test(c)) last = i + 1
    i++
  }
  return last
}

function appendPlugins(text, entry) {
  const close = text.lastIndexOf("}")
  if (close === -1) return defaultConfig(entry)
  const at = lastSignificantEnd(text, close)
  const trimmed = text.slice(0, at).trimEnd()
  const needsComma = trimmed !== "" && !/[\[{]$/.test(trimmed) && !trimmed.endsWith(",")
  const withComma = needsComma ? `${text.slice(0, at)},${text.slice(at)}` : text
  const closeAt = needsComma ? close + 1 : close
  const indent = "  "
  const elementIndent = `${indent}  `
  const block = `\n${indent}"plugins": [\n${elementIndent}${entryText(entry, elementIndent)}\n${indent}]`
  return `${withComma.slice(0, closeAt)}${block}\n${withComma.slice(closeAt)}`
}

function appendElement(text, open, close, elements, entry) {
  if (elements.length === 0) {
    const bracketIndent = indentOf(text, close)
    const elementIndent = `${bracketIndent}  `
    return `${text.slice(0, open + 1)}\n${elementIndent}${entryText(entry, elementIndent)}\n${bracketIndent}${text.slice(close)}`
  }
  const last = elements[elements.length - 1]
  const elementIndent = indentOf(text, last.start)
  const hasTrailingComma = /^\s*,/.test(text.slice(last.end, close))
  const insertion = `${hasTrailingComma ? "" : ","}\n${elementIndent}${entryText(entry, elementIndent)}`
  return `${text.slice(0, last.end)}${insertion}${text.slice(last.end)}`
}

function stripJsonc(text) {
  let out = ""
  let i = 0
  while (i < text.length) {
    const c = text[i]
    if (c === '"') {
      const end = skipString(text, i)
      out += text.slice(i, end)
      i = end
      continue
    }
    if (c === "/" && text[i + 1] === "/") {
      const newline = text.indexOf("\n", i)
      i = newline === -1 ? text.length : newline
      continue
    }
    if (c === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2)
      i = end === -1 ? text.length : end + 2
      continue
    }
    if (c === ",") {
      const next = skipTrivia(text, i + 1)
      if (text[next] === "}" || text[next] === "]") {
        out += " "
        i++
        continue
      }
    }
    out += c
    i++
  }
  return out
}

function verifyLocal(text, entry) {
  try {
    const parsed = JSON.parse(stripJsonc(text))
    return (
      Array.isArray(parsed.plugins) &&
      parsed.plugins.some((item) => typeof item?.package === "string" && samePath(item.package, entry.package))
    )
  } catch {
    return false
  }
}

function verifyNpm(text, repoRoot) {
  try {
    const parsed = JSON.parse(stripJsonc(text))
    if (!Array.isArray(parsed.plugins)) return false
    const entry = localEntry(repoRoot)
    const hasNpm = parsed.plugins.some((item) => item === NPM_PLUGIN)
    const hasLocal = parsed.plugins.some(
      (item) =>
        typeof item?.package === "string" &&
        (samePath(item.package, entry.package) || samePath(item.package, toPosix(repoRoot))),
    )
    return hasNpm && !hasLocal
  } catch {
    return false
  }
}

export function planConfig(text, repoRoot) {
  const entry = localEntry(repoRoot)
  const issues = []
  const notes = []

  if (text.trim() === "") {
    return { status: "change", text: defaultConfig(entry), issues, notes }
  }

  if (countKey(text, "plugins") > 1) {
    return { status: "conflict", issues: ["配置中存在重复的 plugins 键，请先手动合并"], notes }
  }

  const valueStart = findKeyValueStart(text, "plugins")
  if (valueStart === -1) {
    const next = appendPlugins(text, entry)
    if (!verifyLocal(next, entry)) return { status: "conflict", issues: ["无法安全写入 plugins，请手动检查全局配置"], notes }
    return { status: "change", text: next, issues, notes }
  }

  const open = skipTrivia(text, valueStart)
  if (text[open] !== "[") {
    return { status: "conflict", issues: ["plugins 不是数组，请手动检查全局配置"], notes }
  }

  const close = matchBracket(text, open)
  if (close === -1) {
    return { status: "conflict", issues: ["plugins 数组未闭合，请手动检查全局配置"], notes }
  }

  const elements = arrayElements(text, open, close)
  if (elements === undefined) {
    return { status: "conflict", issues: ["plugins 内容不完整，请手动检查全局配置"], notes }
  }

  const npmElements = elements.filter((element) => stringValue(element.raw) === NPM_PLUGIN)
  const npmElement = npmElements[0]
  const legacyElement = elements.find((element) => stringValue(element.raw) === LEGACY_PLUGIN)
  const unknown = elements.filter(
    (element) => stringValue(element.raw) === undefined && objectPackage(element.raw) === undefined,
  )
  const packages = elements.map((element) => objectPackage(element.raw)).filter((value) => typeof value === "string")
  const hasLocal = packages.some((value) => samePath(value, entry.package))
  const hasRepoRoot = packages.some((value) => samePath(value, toPosix(repoRoot)))
  const others = packages.filter((value) => !samePath(value, entry.package) && !samePath(value, toPosix(repoRoot)))

  if (legacyElement) issues.push(`检测到旧包 ${LEGACY_PLUGIN}，请先完成迁移并移除`)
  if (npmElements.length > 1) issues.push(`plugins 中重复出现 ${NPM_PLUGIN}，请先手动去重`)
  if (unknown.length > 0) issues.push("plugins 中存在无法识别的条目，请手动检查")
  if (hasRepoRoot) issues.push(`插件路径指向了仓库根，应改为 ${entry.package}`)
  if (npmElement && hasLocal) issues.push(`同时存在 npm 项 ${NPM_PLUGIN} 与本地目录，只能保留一个`)
  if (issues.length > 0) return { status: "conflict", issues, notes }

  if (hasLocal) {
    if (others.length > 0) notes.push(`已存在其他本地插件路径：${others.join("、")}`)
    return { status: "unchanged", issues, notes }
  }

  if (npmElement && others.length > 0) {
    return {
      status: "conflict",
      issues: [`已存在其他本地插件路径：${others.join("、")}，请人工确认要使用的副本`],
      notes,
    }
  }

  if (npmElement) {
    const replacement = entryText(entry, indentOf(text, npmElement.start))
    const next = text.slice(0, npmElement.start) + replacement + text.slice(npmElement.end)
    if (!verifyLocal(next, entry)) return { status: "conflict", issues: ["改写后的配置无法校验，请手动检查全局配置"], notes }
    return { status: "change", text: next, issues, notes }
  }

  const next = appendElement(text, open, close, elements, entry)
  if (!verifyLocal(next, entry)) return { status: "conflict", issues: ["无法安全写入 plugins，请手动检查全局配置"], notes }
  return { status: "change", text: next, issues, notes }
}

/** 开发后收尾：把本仓库的本地目录项换回 npm 包，其他插件项与注释保持不变。 */
export function planRestore(text, repoRoot) {
  const entry = localEntry(repoRoot)
  const issues = []
  const notes = []

  if (text.trim() === "") return { status: "unchanged", issues, notes }

  if (countKey(text, "plugins") > 1) {
    return { status: "conflict", issues: ["配置中存在重复的 plugins 键，请先手动合并"], notes }
  }

  const valueStart = findKeyValueStart(text, "plugins")
  if (valueStart === -1) return { status: "unchanged", issues, notes }

  const open = skipTrivia(text, valueStart)
  if (text[open] !== "[") {
    return { status: "conflict", issues: ["plugins 不是数组，请手动检查全局配置"], notes }
  }

  const close = matchBracket(text, open)
  if (close === -1) {
    return { status: "conflict", issues: ["plugins 数组未闭合，请手动检查全局配置"], notes }
  }

  const elements = arrayElements(text, open, close)
  if (elements === undefined) {
    return { status: "conflict", issues: ["plugins 内容不完整，请手动检查全局配置"], notes }
  }

  const npmElements = elements.filter((element) => stringValue(element.raw) === NPM_PLUGIN)
  const localElements = elements.filter((element) => {
    const value = objectPackage(element.raw)
    return typeof value === "string" && (samePath(value, entry.package) || samePath(value, toPosix(repoRoot)))
  })

  if (localElements.length === 0) return { status: "unchanged", issues, notes }
  if (npmElements.length > 0) {
    return { status: "conflict", issues: [`同时存在 npm 项 ${NPM_PLUGIN} 与本地目录，请先手动移除本地项`], notes }
  }

  // 从后往前替换，避免前面的替换改变后面元素的索引。
  let next = text
  for (const element of [...localElements].reverse()) {
    next = next.slice(0, element.start) + JSON.stringify(NPM_PLUGIN) + next.slice(element.end)
  }

  if (!verifyNpm(next, repoRoot)) {
    return { status: "conflict", issues: ["改写后的配置无法校验，请手动检查全局配置"], notes }
  }
  return { status: "change", text: next, issues, notes }
}
