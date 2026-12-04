import type { LocationGetInput, OpenCodeClient } from "@opencode/client"

import { formatModelRef, parseModelRef } from "../model-ref.ts"
import { teamRpc, type TeamPolicySummary } from "../rpc.ts"
import type { DashboardAgent, Feedback } from "./model.ts"

export type TeamLocation = NonNullable<LocationGetInput["location"]>

export interface ModelSelectionResult {
  readonly saved: boolean
  readonly tone: Feedback["tone"]
  readonly message: string
  readonly models?: Readonly<Record<string, string>>
  readonly defaultAgent?: boolean
  readonly favorites?: readonly string[]
}

export function errorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") {
    return error.message
  }
  return String(error)
}

function rpcError(error: unknown): string {
  if (typeof error === "object" && error !== null && "type" in error && error.type === "rpc.method_not_found") {
    return `团队 RPC 未注册，请确认当前服务端已加载 opencode-team Server 插件（${errorMessage(error)}）。`
  }
  return errorMessage(error)
}

function conflictMessage(state: TeamPolicySummary): string {
  const migration = state.migration
  const head = `检测到旧版插件 ${state.conflict?.pluginID ?? ""} 仍在加载。`
  const restart = "请移除旧插件并完全重启 OpenCode。"
  if (migration?.status === "applied") {
    const count = migration.agents?.length ?? 0
    const imported = count === 0 ? "当前没有可迁移的子代理" : `已迁移旧全局模型到 ${count} 个子代理`
    return `${head}${imported}；请移除旧插件并完全重启 OpenCode，之后才能调整团队模型。`
  }
  if (migration?.status === "empty") return `${head}旧插件没有启用模型覆盖；${restart}`
  const reason = migration?.errors?.join("; ")
  const label = migration?.status === "unavailable" ? "旧设置迁移不可用" : "旧设置迁移失败"
  return `检测到旧版插件 ${state.conflict?.pluginID ?? ""} 仍在加载，它会覆盖按 Agent 的模型设置。${restart}${reason === undefined ? "" : `（${label}：${reason}）`}`
}

function summarize(result: TeamPolicySummary): string {
  return (result.errors ?? []).join("; ") || "未知错误"
}

function invalidReply(): never {
  throw new Error("团队 RPC 未返回已确认的策略状态，请刷新后重试。")
}

function policyReply(value: unknown): TeamPolicySummary {
  if (typeof value !== "object" || value === null ||
    !("ok" in value) || typeof value.ok !== "boolean" ||
    !("supported" in value) || typeof value.supported !== "boolean") invalidReply()
  return value as TeamPolicySummary
}

function modelsFrom(result: TeamPolicySummary): Readonly<Record<string, string>> {
  const models = result.models
  if (typeof models !== "object" || models === null || Array.isArray(models) ||
    Object.values(models).some((model) => typeof model !== "string")) invalidReply()
  return models
}

function favoritesFrom(result: TeamPolicySummary): readonly string[] {
  const favorites = result.favorites
  if (!Array.isArray(favorites) || favorites.some((favorite) => typeof favorite !== "string")) invalidReply()
  return favorites
}

export function teamPolicy(
  client: () => Pick<OpenCodeClient, "rpc">,
  location: TeamLocation,
  signal?: AbortSignal,
) {
  const options = { location, ...(signal === undefined ? {} : { signal }) }
  const rpc = () => client().rpc(teamRpc)
  return {
    async load(): Promise<
      | {
        readonly summary: TeamPolicySummary
        readonly models: Readonly<Record<string, string>>
        readonly favorites: readonly string[]
      }
      | { readonly problem: string }
    > {
      try {
        const result = policyReply(await rpc().getTeamPolicy({}, options))
        if (!result.supported) {
          return { problem: "当前宿主不支持子代理模型覆盖（所需工具钩子不可用），团队模型功能不可用。" }
        }
        if (!result.ok) return { problem: `无法读取团队模型设置：${summarize(result)}` }
        if (result.conflict !== undefined) return { problem: conflictMessage(result) }
        return { summary: result, models: modelsFrom(result), favorites: favoritesFrom(result) }
      } catch (error) {
        return { problem: `无法读取团队模型设置：${rpcError(error)}` }
      }
    },

    async save(agent: DashboardAgent, model: string | null): Promise<ModelSelectionResult> {
      if (model !== null && !agent.known) {
        return { saved: false, tone: "warning", message: "该 Agent 当前目录不可用，只能清除旧覆盖。" }
      }
      if (model !== null && agent.mode === "primary") {
        return { saved: false, tone: "info", message: "主代理模型由 OpenCode 会话选择，团队策略只覆盖子代理。" }
      }
      try {
        const result = policyReply(await rpc().setAgentModel({ agentID: agent.id, model }, options))
        if (result.conflict !== undefined) throw new Error(conflictMessage(result))
        if (!result.ok || !result.supported) throw new Error(summarize(result))
        const models = modelsFrom(result)
        const parsed = model === null ? undefined : parseModelRef(model)
        const stored = Object.hasOwn(models, agent.id) ? models[agent.id] : undefined
        if (model === null ? stored !== undefined : parsed === undefined || stored !== formatModelRef(parsed)) {
          invalidReply()
        }
        return {
          saved: true,
          tone: "success",
          message: model === null
            ? agent.hostModel === undefined
              ? `已恢复 ${agent.name} 的 OpenCode 原生模型选择`
              : `已清除 ${agent.name} 的团队覆盖，回到 Agent 配置的 ${agent.hostModel}`
            : `${agent.name} 的子代理模型已设为 ${stored}`,
          models,
        }
      } catch (error) {
        return { saved: false, tone: "error", message: `保存 Agent 模型失败：${rpcError(error)}` }
      }
    },

    async saveBatch(agents: readonly DashboardAgent[], model: string): Promise<ModelSelectionResult> {
      if (agents.length === 0 || agents.some(agent => !agent.canConfigure)) {
        return { saved: false, tone: "warning", message: "请选择仍可配置的子代理后再应用。" }
      }
      const agentIDs = [...new Set(agents.map(agent => agent.id))]
      try {
        const parsed = parseModelRef(model)
        if (parsed === undefined) throw new Error(`模型引用无效：${model}`)
        const expected = formatModelRef(parsed)
        const result = policyReply(await rpc().setAgentModels({ agentIDs, model: expected }, options))
        if (result.conflict !== undefined) throw new Error(conflictMessage(result))
        if (!result.ok || !result.supported) throw new Error(summarize(result))
        const models = modelsFrom(result)
        if (!agentIDs.every(id => Object.hasOwn(models, id) && models[id] === expected)) invalidReply()
        return { saved: true, tone: "success", message: `已将 ${agentIDs.length} 个子代理的模型设为 ${expected}`, models }
      } catch (error) {
        return { saved: false, tone: "error", message: `批量保存模型失败：${rpcError(error)}` }
      }
    },

    async setFavorite(model: string, favorite: boolean): Promise<ModelSelectionResult> {
      const parsed = parseModelRef(model)
      if (parsed === undefined) {
        return { saved: false, tone: "error", message: `无法收藏非法模型引用：${model}` }
      }
      const base = formatModelRef({ providerID: parsed.providerID, id: parsed.id })
      try {
        const result = policyReply(await rpc().setModelFavorite({ model: base, favorite }, options))
        if (result.conflict !== undefined) throw new Error(conflictMessage(result))
        if (!result.ok || !result.supported) throw new Error(summarize(result))
        const favorites = favoritesFrom(result)
        if (favorites.includes(base) !== favorite) invalidReply()
        return {
          saved: true,
          tone: "success",
          message: favorite ? `已收藏 ${base}` : `已取消收藏 ${base}`,
          favorites,
        }
      } catch (error) {
        return { saved: false, tone: "error", message: `保存模型收藏失败：${rpcError(error)}` }
      }
    },

    async setDefault(enabled: boolean): Promise<ModelSelectionResult> {
      try {
        const result = policyReply(await rpc().setDefaultAgent({ enabled }, options))
        if (result.conflict !== undefined) throw new Error(conflictMessage(result))
        if (!result.ok || !result.supported) throw new Error(summarize(result))
        if (result.defaultAgent !== enabled) invalidReply()
        const warnings = result.warnings ?? []
        return {
          saved: true,
          tone: warnings.length > 0 ? "warning" : "success",
          message: warnings.length > 0
            ? warnings.join("；")
            : result.defaultAgent
              ? "已开启：新会话默认使用 Orchestrator（若配置了 default_agent 仍以配置为准）。"
              : "已关闭：新会话默认代理跟随 OpenCode 配置。",
          defaultAgent: result.defaultAgent,
        }
      } catch (error) {
        return { saved: false, tone: "error", message: `保存默认代理设置失败：${rpcError(error)}` }
      }
    },
  }
}
