export interface ModelRef {
  readonly providerID: string
  readonly id: string
  readonly variant?: string
}

export function parseModelRef(input: string): ModelRef | undefined {
  const providerEnd = input.indexOf("/")
  if (providerEnd <= 0) return undefined
  const variantStart = input.indexOf("#", providerEnd + 1)
  const providerID = input.slice(0, providerEnd)
  const id = input.slice(providerEnd + 1, variantStart === -1 ? undefined : variantStart)
  const variant = variantStart === -1 ? undefined : input.slice(variantStart + 1)
  if (!id || providerID.includes("#") || (variant !== undefined && (!variant || variant.includes("#")))) {
    return undefined
  }
  return { providerID, id, ...(variant === undefined ? {} : { variant }) }
}

export function formatModelRef(ref: ModelRef): string {
  return `${ref.providerID}/${ref.id}${ref.variant === undefined ? "" : `#${ref.variant}`}`
}

export function isChatModel(model: { readonly type?: string }): boolean {
  return model.type === undefined || model.type === "chat"
}

export type AgentMode = "primary" | "subagent" | "all"
export type ModelStatus = "native" | "inherit" | "custom"
export type ModelSource = "team" | "agent" | "none"
export type PermissionEffect = "allow" | "deny" | "ask"
export type Tone = "neutral" | "accent" | "success" | "warning" | "error" | "info"
export type FeedbackTone = "info" | "success" | "warning" | "error"

export interface Feedback {
  readonly tone: FeedbackTone
  readonly message: string
}

export interface ModelInfo {
  readonly id: string
  readonly providerID: string
  readonly name: string
  readonly type?: string
  readonly variants?: readonly { readonly id: string }[]
  readonly cost?: readonly {
    readonly input: number
    readonly output: number
    readonly tier?: unknown
  }[]
  readonly limit?: { readonly context?: number; readonly output?: number }
}

export interface ProviderInfo {
  readonly id: string
  readonly name?: string
}

export interface AgentInfo {
  readonly id: string
  readonly name?: string
  readonly mode?: AgentMode
  readonly hidden?: boolean
  readonly description?: string
  readonly system?: string
  readonly model?: { readonly providerID: string; readonly id: string; readonly variant?: string }
  readonly permissions?: readonly {
    readonly action: string
    readonly resource: string
    readonly effect: PermissionEffect
  }[]
}

export interface DashboardAgentInput {
  readonly id: string
  readonly name?: string
  readonly mode?: AgentMode
  readonly hidden?: boolean
  readonly description?: string
  readonly system?: string
  readonly model?: AgentInfo["model"]
  readonly permissions?: AgentInfo["permissions"]
  readonly known: boolean
}

export interface PromptInfo {
  readonly available: boolean
  readonly text?: string
  readonly reason?: string
}

export interface PermissionHighlight {
  readonly effect: PermissionEffect
  readonly action: string
  readonly resource: string
}

export interface PermissionSummary {
  readonly total: number
  readonly allow: number
  readonly ask: number
  readonly deny: number
  readonly defaultEffect?: PermissionEffect
  readonly highlights: readonly PermissionHighlight[]
}

export interface ModelParts {
  readonly provider?: string
  readonly model: string
  readonly variant?: string
}

export interface DashboardAgent {
  readonly id: string
  readonly name: string
  readonly mode: AgentMode
  readonly known: boolean
  readonly description?: string
  readonly teamModel?: string
  readonly hostModel?: string
  readonly effectiveModel?: string
  readonly modelLabel: string
  readonly modelRefLabel?: string
  readonly modelParts: ModelParts
  readonly variantLabel: string
  readonly status: ModelStatus
  readonly statusLabel: string
  readonly source: ModelSource
  readonly sourceLabel: string
  readonly configTag: string
  readonly configBadge: string
  readonly configTone: Tone
  readonly canConfigure: boolean
  readonly canRestore: boolean
  readonly prompt: PromptInfo
  readonly permissions: PermissionSummary
  readonly searchText: string
}

export interface DashboardGroup {
  readonly key: "primary" | "subagents" | "unavailable"
  readonly title: string
  readonly count: number
  readonly agents: readonly DashboardAgent[]
}

export interface ModelGroup {
  readonly providerID: string
  readonly providerName: string
  readonly models: readonly ModelInfo[]
  readonly favoriteGroup?: boolean
}

export const FAVORITES_GROUP_ID = "__favorites__"
export const TEAM_SUBAGENT_IDS = ["qa", "reviewer", "general", "explore"] as const

export const STATUS_LABELS: Readonly<Record<ModelStatus, string>> = {
  native: "原生",
  inherit: "继承",
  custom: "自定义",
}

export const SOURCE_LABELS: Readonly<Record<ModelSource, string>> = {
  team: "团队策略",
  agent: "Agent 配置",
  none: "无独立模型",
}

export function feedbackDismissMs(tone: FeedbackTone): number {
  if (tone === "error") return 0
  if (tone === "warning") return 6000
  return 4000
}

export function statusTone(status: ModelStatus): Tone {
  return status === "custom" ? "accent" : "neutral"
}

export function effectTone(effect: PermissionEffect): Tone {
  if (effect === "deny") return "error"
  if (effect === "ask") return "warning"
  return "neutral"
}

export function roleLabel(mode: AgentMode): string {
  if (mode === "primary") return "PRIMARY"
  if (mode === "all") return "ALL"
  return "SUBAGENT"
}

export function formatContextWindow(tokens: number): string {
  if (!Number.isFinite(tokens) || tokens <= 0) return "-"
  if (tokens >= 1_000_000) {
    const value = tokens / 1_000_000
    return `${Number.isInteger(value) ? value : value.toFixed(1)}M`
  }
  if (tokens >= 1_000) {
    const value = tokens / 1_000
    return `${Number.isInteger(value) ? value : value.toFixed(1)}K`
  }
  return String(tokens)
}

function formatPrice(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0"
  return value < 1
    ? value.toFixed(3).replace(/0+$/, "").replace(/\.$/, "")
    : value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")
}

export function formatModelPrice(model: ModelInfo | undefined): string | undefined {
  const cost = model?.cost?.find((entry) => entry.tier === undefined) ?? model?.cost?.[0]
  if (cost === undefined) return undefined
  if (cost.input === 0 && cost.output === 0) return "免费"
  return `输入 $${formatPrice(cost.input)}/1M · 输出 $${formatPrice(cost.output)}/1M`
}

function providerName(providers: readonly ProviderInfo[], providerID: string): string {
  const provider = providers.find((candidate) => candidate.id === providerID)
  const name = provider?.name?.trim()
  return name === undefined || name === "" ? providerID : name
}

export function providerLabel(providers: readonly ProviderInfo[], providerID: string): string {
  return providerName(providers, providerID)
}

export function modelRefOf(model: ModelInfo): string {
  return `${model.providerID}/${model.id}`
}

export function resolveModel(models: readonly ModelInfo[], baseRef: string): ModelInfo | undefined {
  return models.find((candidate) => modelRefOf(candidate) === baseRef)
}

export function variantsFor(model: ModelInfo | undefined): readonly string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const variant of model?.variants ?? []) {
    if (variant.id === "" || seen.has(variant.id)) continue
    seen.add(variant.id)
    result.push(variant.id)
  }
  return result
}

export function variantForSelection(
  model: ModelInfo | undefined,
  currentBase: string | undefined,
  currentVariant: string | undefined,
  selectedRef: string,
): string | undefined {
  if (currentBase === undefined || currentBase !== selectedRef) return undefined
  const available = variantsFor(model)
  return currentVariant !== undefined && available.includes(currentVariant)
    ? currentVariant
    : undefined
}

export function buildModelRef(baseRef: string, variant: string | undefined): string {
  return variant === undefined || variant === "" ? baseRef : `${baseRef}#${variant}`
}

export function hostModelRef(model: AgentInfo["model"]): string | undefined {
  if (model === undefined) return undefined
  return formatModelRef({ providerID: model.providerID, id: model.id, variant: model.variant })
}

function preferredRank(id: string): number {
  const index = TEAM_SUBAGENT_IDS.indexOf(id as (typeof TEAM_SUBAGENT_IDS)[number])
  return index === -1 ? TEAM_SUBAGENT_IDS.length : index
}

function matchesModel(
  model: ModelInfo,
  tokens: readonly string[],
  providers: readonly ProviderInfo[],
): boolean {
  if (!isChatModel(model)) return false
  const provider = providerLabel(providers, model.providerID)
  const text = [model.name, model.id, model.providerID, provider, modelRefOf(model)]
    .join(" ")
    .toLowerCase()
  return tokens.every((token) => text.includes(token))
}

function sortModels(list: ModelInfo[], current?: string): ModelInfo[] {
  return [...list].sort((left, right) => {
    const currentRank = (model: ModelInfo) => (modelRefOf(model) === current ? 0 : 1)
    return (
      currentRank(left) - currentRank(right) ||
      (left.name || left.id).localeCompare(right.name || right.id) ||
      left.id.localeCompare(right.id)
    )
  })
}

export function modelGroups(
  models: readonly ModelInfo[],
  providers: readonly ProviderInfo[],
  query: string,
  favorites: readonly string[] = [],
  current?: string,
): ModelGroup[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const favoriteSet = new Set(favorites)
  const favoriteModels: ModelInfo[] = []
  const byProvider = new Map<string, { name: string; models: ModelInfo[] }>()
  for (const model of models) {
    if (!matchesModel(model, tokens, providers)) continue
    if (favoriteSet.has(modelRefOf(model))) {
      favoriteModels.push(model)
      continue
    }
    const provider = providerLabel(providers, model.providerID)
    const group = byProvider.get(model.providerID) ?? { name: provider, models: [] }
    group.models.push(model)
    byProvider.set(model.providerID, group)
  }
  const hasCurrent = (list: readonly ModelInfo[]) =>
    current !== undefined && list.some((model) => modelRefOf(model) === current)
  const providerGroups: ModelGroup[] = [...byProvider.entries()]
    .map(([providerID, group]) => ({
      providerID,
      providerName: group.name,
      models: sortModels(group.models, current),
    }))
    .sort(
      (left, right) =>
        Number(hasCurrent(right.models)) - Number(hasCurrent(left.models)) ||
        left.providerName.localeCompare(right.providerName) ||
        left.providerID.localeCompare(right.providerID),
    )
  if (favoriteModels.length === 0) return providerGroups
  return [
    {
      providerID: FAVORITES_GROUP_ID,
      providerName: "FAVORITES",
      models: sortModels(favoriteModels, current),
      favoriteGroup: true,
    },
    ...providerGroups,
  ]
}

export function describeModel(
  ref: string | undefined,
  mode: AgentMode,
  models: readonly ModelInfo[],
  providers: readonly ProviderInfo[],
): {
  readonly label: string
  readonly variantLabel: string
  readonly refLabel?: string
  readonly parts: ModelParts
} {
  if (ref === undefined) {
    return {
      label: mode === "primary" ? "OpenCode 原生选择" : "继承调用方模型",
      variantLabel: "-",
      parts: { model: mode === "primary" ? "OpenCode 会话选择" : "继承调用方模型" },
    }
  }
  const parsed = parseModelRef(ref)
  if (parsed === undefined) {
    return {
      label: `${ref}（引用格式无效）`,
      variantLabel: "-",
      refLabel: ref,
      parts: { model: ref },
    }
  }
  const model = models.find(
    (candidate) => candidate.providerID === parsed.providerID && candidate.id === parsed.id,
  )
  const variantLabel = parsed.variant ?? "默认（不附加变体）"
  if (model === undefined) {
    return {
      label: `${ref}（当前目录不可用）`,
      variantLabel,
      refLabel: ref,
      parts: {
        provider: providerName(providers, parsed.providerID),
        model: parsed.id,
        ...(parsed.variant === undefined ? {} : { variant: parsed.variant }),
      },
    }
  }
  const base = `${providerName(providers, parsed.providerID)} / ${model.name}`
  return {
    label: parsed.variant === undefined ? base : `${base} · ${parsed.variant}`,
    variantLabel,
    refLabel: ref,
    parts: {
      provider: providerName(providers, parsed.providerID),
      model: model.name || model.id,
      ...(parsed.variant === undefined ? {} : { variant: parsed.variant }),
    },
  }
}

function classifyModel(input: {
  readonly mode: AgentMode
  readonly teamModel?: string
  readonly hostModel?: string
}): { readonly status: ModelStatus; readonly source: ModelSource } {
  if (input.teamModel !== undefined) return { status: "custom", source: "team" }
  if (input.hostModel !== undefined) return { status: "custom", source: "agent" }
  if (input.mode === "primary") return { status: "native", source: "none" }
  return { status: "inherit", source: "none" }
}

const PROMPT_UNAVAILABLE = "宿主未为该 Agent 提供独立 System Prompt。"

export function promptInfo(system: string | undefined): PromptInfo {
  if (system === undefined) return { available: false, reason: PROMPT_UNAVAILABLE }
  const text = system.replace(/\r\n?/g, "\n")
  if (text.trim() === "") return { available: false, reason: PROMPT_UNAVAILABLE }
  const lines = text.split("\n")
  if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop()
  return { available: true, text: lines.join("\n") }
}

export function summarizePermissions(
  rules: readonly {
    readonly action: string
    readonly resource: string
    readonly effect: PermissionEffect
  }[] | undefined,
): PermissionSummary {
  if (rules === undefined || rules.length === 0) {
    return { total: 0, allow: 0, ask: 0, deny: 0, highlights: [] }
  }
  const seen = new Set<string>()
  const effective: { action: string; resource: string; effect: PermissionEffect }[] = []
  for (let index = rules.length - 1; index >= 0; index--) {
    const rule = rules[index]!
    const key = `${rule.action}\u0000${rule.resource}`
    if (seen.has(key)) continue
    seen.add(key)
    effective.push({ action: rule.action, resource: rule.resource, effect: rule.effect })
  }
  effective.reverse()

  let allow = 0
  let ask = 0
  let deny = 0
  for (const rule of effective) {
    if (rule.effect === "allow") allow++
    else if (rule.effect === "ask") ask++
    else deny++
  }

  const fallback = effective.find((rule) => rule.action === "*" && rule.resource === "*")
  const noteworthy = effective.filter(
    (rule) =>
      rule.resource !== "*" ||
      ["shell", "edit", "subagent", "question", "todowrite", "external_directory", "browser", "skill"].includes(
        rule.action,
      ),
  )
  const rank = (effect: PermissionEffect) => (effect === "deny" ? 0 : effect === "ask" ? 1 : 2)
  const highlights = noteworthy
    .sort((left, right) => rank(left.effect) - rank(right.effect))
    .slice(0, 4)

  return {
    total: effective.length,
    allow,
    ask,
    deny,
    ...(fallback === undefined ? {} : { defaultEffect: fallback.effect }),
    highlights,
  }
}

export function buildDashboardAgent(
  input: DashboardAgentInput,
  overrides: Readonly<Record<string, string>>,
  models: readonly ModelInfo[],
  providers: readonly ProviderInfo[],
): DashboardAgent {
  const mode = input.mode ?? "subagent"
  const teamModel = overrides[input.id]
  const hostModel = hostModelRef(input.model)
  const effectiveModel = teamModel ?? hostModel
  const { status, source } = classifyModel({
    mode,
    ...(teamModel === undefined ? {} : { teamModel }),
    ...(hostModel === undefined ? {} : { hostModel }),
  })
  const described = describeModel(effectiveModel, mode, models, providers)
  const prompt = input.known
    ? promptInfo(input.system)
    : {
        available: false,
        reason: "该 Agent 不在团队视图中，无法读取它的角色定义与 System Prompt。",
      }
  const description = input.known
    ? input.description?.trim() || undefined
    : "该 Agent 不在团队视图中；只能清除旧覆盖。"
  const name = input.name?.trim() || input.id
  const configTag = source === "team" ? "团队" : source === "agent" ? "Agent" : STATUS_LABELS[status]
  const configBadge = source === "team" ? "团队覆盖" : source === "agent" ? "Agent 配置" : STATUS_LABELS[status]
  const searchText = [
    input.id,
    name,
    mode,
    status,
    STATUS_LABELS[status],
    SOURCE_LABELS[source],
    described.label,
    teamModel ?? "",
    hostModel ?? "",
  ]
    .join(" ")
    .toLowerCase()

  return {
    id: input.id,
    name,
    mode,
    known: input.known,
    ...(description === undefined ? {} : { description }),
    ...(teamModel === undefined ? {} : { teamModel }),
    ...(hostModel === undefined ? {} : { hostModel }),
    ...(effectiveModel === undefined ? {} : { effectiveModel }),
    modelLabel: described.label,
    ...(described.refLabel === undefined ? {} : { modelRefLabel: described.refLabel }),
    modelParts: described.parts,
    variantLabel: described.variantLabel,
    status,
    statusLabel: STATUS_LABELS[status],
    source,
    sourceLabel: SOURCE_LABELS[source],
    configTag,
    configBadge,
    configTone: statusTone(status),
    canConfigure: input.known && input.hidden !== true && mode !== "primary",
    canRestore: teamModel !== undefined,
    prompt,
    permissions: summarizePermissions(input.permissions),
    searchText,
  }
}

export function buildDashboardGroups(
  inputs: readonly DashboardAgentInput[],
  overrides: Readonly<Record<string, string>>,
  models: readonly ModelInfo[],
  providers: readonly ProviderInfo[],
): DashboardGroup[] {
  const known: DashboardAgentInput[] = []
  const knownIDs = new Set<string>()
  for (const agent of inputs) {
    if (agent.hidden) continue
    if (agent.mode === "primary" && agent.id !== "orchestrator") continue
    known.push(agent)
    knownIDs.add(agent.id)
  }

  const primary = known
    .filter((agent) => agent.mode === "primary")
    .map((agent) => buildDashboardAgent(agent, overrides, models, providers))
    .sort((left, right) => left.id.localeCompare(right.id))
  const subagents = known
    .filter((agent) => agent.mode !== "primary")
    .map((agent) => buildDashboardAgent(agent, overrides, models, providers))
    .sort(
      (left, right) =>
        preferredRank(left.id) - preferredRank(right.id) || left.id.localeCompare(right.id),
    )
  const unavailable = Object.keys(overrides)
    .filter((id) => !knownIDs.has(id))
    .sort()
    .map((id) =>
      buildDashboardAgent(
        { id, name: id, mode: "subagent", known: false },
        overrides,
        models,
        providers,
      ),
    )

  return [
    ...(primary.length === 0
      ? []
      : [{ key: "primary" as const, title: "PRIMARY", count: primary.length, agents: primary }]),
    ...(subagents.length === 0
      ? []
      : [
          {
            key: "subagents" as const,
            title: "SUBAGENTS",
            count: subagents.length,
            agents: subagents,
          },
        ]),
    ...(unavailable.length === 0
      ? []
      : [
          {
            key: "unavailable" as const,
            title: "已保存但不在团队视图",
            count: unavailable.length,
            agents: unavailable,
          },
        ]),
  ]
}

export function filterDashboardGroups(
  groups: readonly DashboardGroup[],
  query: string,
): DashboardGroup[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return [...groups]
  return groups.flatMap((group) => {
    const agents = group.agents.filter((agent) =>
      tokens.every((token) => agent.searchText.includes(token)),
    )
    if (agents.length === 0) return []
    return [{ ...group, count: agents.length, agents }]
  })
}
