import type { AgentInfo, DashboardAgent, DashboardAgentInput, ModelInfo, ProviderInfo } from "./model.ts"
import { isChatModel } from "./model.ts"
import { errorMessage, responseError, teamPolicy, type ModelSelectionResult, type TeamPolicySummary } from "./policy.ts"

export const missingLocation = "当前会话尚未提供项目目录。"

export interface TeamData {
  readonly agents: readonly DashboardAgentInput[]
  readonly overrides: Readonly<Record<string, string>>
  readonly models: readonly ModelInfo[]
  readonly providers: readonly ProviderInfo[]
  readonly modelError?: string
  readonly warning?: string
  readonly agentsSupported: boolean
  readonly agentsError?: string
  readonly defaultAgent: boolean
  readonly favorites: readonly string[]
}

export type LoadTeamDashboardResult =
  | { readonly kind: "ready"; readonly data: TeamData }
  | { readonly kind: "blocked"; readonly message: string }

export interface TeamScope {
  readonly directory?: string
  readonly server?: string
}

function scopeOptions(scope: TeamScope): ServerRequestOptions {
  return {
    ...(scope.server === undefined || scope.server === "" ? {} : { server: scope.server }),
    ...(scope.directory === undefined || scope.directory === "" ? {} : { directory: scope.directory }),
  }
}

async function requestItems<T>(server: ServerService, path: string, scope: TeamScope): Promise<unknown[]> {
  const response = await server.RequestAsync<{ data?: unknown }>("GET", path, undefined, scopeOptions(scope))
  if (!response.ok) throw new Error(responseError(response))
  const data = response.json?.data
  if (!Array.isArray(data)) throw new Error("目录未返回数据")
  return data
}

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

function normalizeModel(raw: unknown): ModelInfo | undefined {
  const value = record(raw)
  if (value === undefined) return undefined
  const id = typeof value.id === "string" && value.id !== ""
    ? value.id
    : typeof value.modelID === "string" && value.modelID !== ""
      ? value.modelID
      : undefined
  const providerID = typeof value.providerID === "string" ? value.providerID : undefined
  if (id === undefined || providerID === undefined || providerID === "") return undefined
  const variants = Array.isArray(value.variants)
    ? value.variants.flatMap((entry) => {
        const item = record(entry)
        return item !== undefined && typeof item.id === "string" && item.id !== ""
          ? [{ id: item.id }]
          : []
      })
    : undefined
  const cost = Array.isArray(value.cost)
    ? value.cost.flatMap((entry) => {
        const item = record(entry)
        if (
          item === undefined ||
          typeof item.input !== "number" ||
          typeof item.output !== "number"
        ) {
          return []
        }
        return [{ input: item.input, output: item.output, ...(item.tier === undefined ? {} : { tier: item.tier }) }]
      })
    : undefined
  const limitRaw = record(value.limit)
  const limit = limitRaw === undefined
    ? undefined
    : {
        ...(typeof limitRaw.context === "number" ? { context: limitRaw.context } : {}),
        ...(typeof limitRaw.output === "number" ? { output: limitRaw.output } : {}),
      }
  return {
    id,
    providerID,
    name: typeof value.name === "string" && value.name !== "" ? value.name : id,
    ...(typeof value.type === "string" ? { type: value.type } : {}),
    ...(variants === undefined ? {} : { variants }),
    ...(cost === undefined ? {} : { cost }),
    ...(limit === undefined ? {} : { limit }),
  }
}

function normalizeProvider(raw: unknown): ProviderInfo | undefined {
  const value = record(raw)
  if (value === undefined || typeof value.id !== "string" || value.id === "") return undefined
  return {
    id: value.id,
    ...(typeof value.name === "string" ? { name: value.name } : {}),
  }
}

function normalizePermissions(raw: unknown): AgentInfo["permissions"] {
  if (!Array.isArray(raw)) return undefined
  const rules: { readonly action: string; readonly resource: string; readonly effect: "allow" | "deny" | "ask" }[] = []
  for (const entry of raw) {
    const item = record(entry)
    if (
      item === undefined ||
      typeof item.action !== "string" ||
      typeof item.resource !== "string" ||
      (item.effect !== "allow" && item.effect !== "ask" && item.effect !== "deny")
    ) {
      continue
    }
    rules.push({ action: item.action, resource: item.resource, effect: item.effect })
  }
  return rules
}

function normalizeAgent(raw: unknown): DashboardAgentInput | undefined {
  const value = record(raw)
  if (value === undefined || typeof value.id !== "string" || value.id === "") return undefined
  const mode = value.mode === "primary" || value.mode === "all" || value.mode === "subagent"
    ? value.mode
    : undefined
  const modelRaw = record(value.model)
  const model = modelRaw !== undefined &&
    typeof modelRaw.providerID === "string" &&
    typeof modelRaw.id === "string"
    ? {
        providerID: modelRaw.providerID,
        id: modelRaw.id,
        ...(typeof modelRaw.variant === "string" ? { variant: modelRaw.variant } : {}),
      }
    : undefined
  const permissions = normalizePermissions(value.permissions)
  return {
    id: value.id,
    ...(typeof value.name === "string" ? { name: value.name } : {}),
    ...(mode === undefined ? {} : { mode }),
    ...(value.hidden === true ? { hidden: true } : {}),
    ...(typeof value.description === "string" ? { description: value.description } : {}),
    ...(typeof value.system === "string" ? { system: value.system } : {}),
    ...(model === undefined ? {} : { model }),
    ...(permissions === undefined ? {} : { permissions }),
    known: true,
  }
}

function dashboardData(
  policy: {
    readonly summary: TeamPolicySummary
    readonly models: Readonly<Record<string, string>>
    readonly favorites: readonly string[]
  },
  agents: readonly DashboardAgentInput[],
  catalog: {
    readonly models: readonly ModelInfo[]
    readonly providers: readonly ProviderInfo[]
    readonly modelError?: string
  },
  warning?: string,
): TeamData {
  const { summary } = policy
  const warnings = [warning, ...(summary.warnings ?? [])].filter(Boolean)
  return {
    ...catalog,
    agents,
    overrides: policy.models,
    ...(warnings.length === 0 ? {} : { warning: warnings.join("；") }),
    agentsSupported: summary.agentsSupported ?? false,
    ...(summary.agentsError === undefined ? {} : { agentsError: summary.agentsError }),
    defaultAgent: summary.defaultAgent === true,
    favorites: policy.favorites,
  }
}

export function desktopTeam(server: ServerService, location: TeamScope | undefined): {
  load(): Promise<LoadTeamDashboardResult>
  save(agent: DashboardAgent, model: string | null): Promise<ModelSelectionResult>
  saveBatch(agents: readonly DashboardAgent[], model: string): Promise<ModelSelectionResult>
  setDefault(enabled: boolean): Promise<ModelSelectionResult>
  favorite(model: string, favorite: boolean): Promise<ModelSelectionResult>
} {
  const directory = location?.directory
  const serverKey = location?.server
  if (!directory?.trim()) {
    const failed = async (): Promise<ModelSelectionResult> => ({
      saved: false, tone: "error", message: missingLocation,
    })
    return {
      load: async () => ({ kind: "blocked", message: missingLocation }),
      save: failed,
      saveBatch: failed,
      setDefault: failed,
      favorite: failed,
    }
  }
  const scope: TeamScope = {
    directory,
    ...(serverKey === undefined || serverKey === "" ? {} : { server: serverKey }),
  }
  const policy = teamPolicy(server, scope)
  return {
    async load(): Promise<LoadTeamDashboardResult> {
      const state = await policy.load()
      if ("problem" in state) return { kind: "blocked", message: state.problem }

      const [agents, models, providers] = await Promise.allSettled([
        requestItems<unknown>(server, "/api/agent", scope).then((items) =>
          items.flatMap((entry) => {
            const agent = normalizeAgent(entry)
            return agent === undefined ? [] : [agent]
          }),
        ),
        requestItems<unknown>(server, "/api/model", scope).then((items) =>
          items.flatMap((entry) => {
            const model = normalizeModel(entry)
            return model === undefined || !isChatModel(model) ? [] : [model]
          }),
        ),
        requestItems<unknown>(server, "/api/provider", scope).then((items) =>
          items.flatMap((entry) => {
            const provider = normalizeProvider(entry)
            return provider === undefined ? [] : [provider]
          }),
        ),
      ])
      if (agents.status === "rejected") {
        return { kind: "blocked", message: `无法读取 Agent 列表：${errorMessage(agents.reason)}` }
      }
      const modelList: readonly ModelInfo[] = models.status === "fulfilled" ? models.value : []
      const providerList: readonly ProviderInfo[] = providers.status === "fulfilled" ? providers.value : []
      return {
        kind: "ready",
        data: dashboardData(state, agents.value, {
          models: modelList,
          providers: providerList,
          ...(models.status === "rejected" ? { modelError: `无法读取模型列表：${errorMessage(models.reason)}` } : {}),
        }, providers.status === "rejected"
          ? `无法读取 Provider 列表，将显示 Provider ID：${errorMessage(providers.reason)}`
          : undefined),
      }
    },
    save: policy.save,
    saveBatch: policy.saveBatch,
    favorite: policy.setFavorite,
    async setDefault(enabled) {
      const result = await policy.setDefault(enabled)
      if (!result.saved || result.tone !== "success") return result
      return {
        ...result,
        message: enabled
          ? "已保存 Orchestrator 默认代理偏好。Desktop 在使用宿主默认代理时会读取此偏好。"
          : "已关闭。后续新会话的默认代理跟随 OpenCode。",
      }
    },
  }
}
