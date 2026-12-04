import type { ModelInfo, OpenCodeClient, ProviderInfo } from "@opencode/client"

import { isChatModel } from "../model-ref.ts"
import { dashboardData, type LoadTeamDashboardResult } from "../view/team-data.ts"
import { errorMessage, teamPolicy, type ModelSelectionResult, type TeamLocation } from "../view/team-policy.ts"
import type { DashboardAgent } from "../view/model.ts"

export const missingLocation = "当前会话尚未提供项目目录。"

type DesktopClient = Pick<OpenCodeClient, "rpc"> & {
  [K in "agent" | "model" | "provider"]: Pick<OpenCodeClient[K], "list">
}

function items<T>(response: { data: T[] }): T[] {
  if (!Array.isArray(response?.data)) throw new Error("目录未返回数据")
  return response.data
}

export function desktopTeam(client: DesktopClient, location: TeamLocation | undefined, signal?: AbortSignal): {
  load(): Promise<LoadTeamDashboardResult>
  save(agent: DashboardAgent, model: string | null): Promise<ModelSelectionResult>
  saveBatch(agents: readonly DashboardAgent[], model: string): Promise<ModelSelectionResult>
  setDefault(enabled: boolean): Promise<ModelSelectionResult>
  favorite(model: string, favorite: boolean): Promise<ModelSelectionResult>
} {
  const directory = location?.directory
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
  const scope = { directory }
  const policy = teamPolicy(() => client, scope, signal)
  const options = { signal }
  const input = { location: scope }
  return {
    async load(): Promise<LoadTeamDashboardResult> {
      const state = await policy.load()
      if ("problem" in state) return { kind: "blocked", message: state.problem }

      const [agents, models, providers] = await Promise.allSettled([
        Promise.resolve().then(() => client.agent.list(input, options)).then(items),
        Promise.resolve().then(() => client.model.list(input, options)).then(items),
        Promise.resolve().then(() => client.provider.list(input, options)).then(items),
      ])
      if (agents.status === "rejected") {
        return { kind: "blocked", message: `无法读取 Agent 列表：${errorMessage(agents.reason)}` }
      }
      const modelList: readonly ModelInfo[] = models.status === "fulfilled" ? models.value.filter(isChatModel) : []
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
