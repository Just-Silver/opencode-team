import type { AgentInfo, ModelInfo, ProviderInfo } from "@opencode/client"
import type { Plugin } from "@opencode/plugin/tui"

import { isChatModel } from "../model-ref.ts"
import type { DashboardAgent } from "./model.ts"
import { dashboardData, type LoadTeamDashboardResult } from "./team-data.ts"
import { errorMessage as message, teamPolicy, type ModelSelectionResult } from "./team-policy.ts"

export type { LoadTeamDashboardResult, TeamDashboardData } from "./team-data.ts"
export type { ModelSelectionResult } from "./team-policy.ts"

type Context = Plugin.Context
type Location = ReturnType<typeof currentLocation>

export function currentLocation(ctx: Context): NonNullable<Context["location"]> {
  return ctx.location ?? ctx.data.location.default()
}

/**
 * 面板打开时重新同步 Agent 定义，System Prompt 与权限必须来自宿主当前生效值；
 * 同步失败但有缓存时继续展示，并明确标注可能不是最新。
 */
export async function loadTeamDashboard(
  ctx: Context,
  location: Location,
): Promise<LoadTeamDashboardResult> {
  const state = await teamPolicy(() => ctx.client, location).load()
  if ("problem" in state) return { kind: "blocked", message: state.problem }

  const agents = await readAgents(ctx, location)
  if (agents.message !== undefined) return { kind: "blocked", message: agents.message }

  const models = await readModels(ctx, location)
  const providers = await readProviders(ctx, location)
  return {
    kind: "ready",
    data: dashboardData(state, agents.agents, {
      models: models.models,
      providers,
      ...(models.error === undefined ? {} : { modelError: models.error }),
    }, agents.warning),
  }
}

export async function saveAgentModel(
  ctx: Context,
  location: Location,
  agent: DashboardAgent,
  model: string | null,
): Promise<ModelSelectionResult> {
  return teamPolicy(() => ctx.client, location).save(agent, model)
}

export async function restoreAgentModel(
  ctx: Context,
  location: Location,
  agent: DashboardAgent,
): Promise<ModelSelectionResult> {
  if (!agent.canRestore) {
    return {
      saved: false,
      tone: "info",
      message: `${agent.name} 没有团队模型覆盖，无需恢复。`,
    }
  }
  return saveAgentModel(ctx, location, agent, null)
}

async function readAgents(
  ctx: Context,
  location: Location,
): Promise<{ readonly agents: AgentInfo[]; readonly warning?: string; readonly message?: string }> {
  const collection = ctx.data.location.agent
  let warning: string | undefined
  try {
    await collection.sync(location)
  } catch (error) {
    const cached = collection.list(location)
    if (cached === undefined) return { agents: [], message: `无法读取 Agent 列表：${message(error)}` }
    warning = `Agent 定义同步失败，正在使用缓存，内容可能不是最新：${message(error)}`
  }
  try {
    const agents = collection.list(location)
    if (agents === undefined) throw new Error("Agent 目录未返回数据")
    return { agents, ...(warning === undefined ? {} : { warning }) }
  } catch (error) {
    return { agents: [], message: `无法读取 Agent 列表：${message(error)}` }
  }
}

async function readModels(
  ctx: Context,
  location: Location,
  force = false,
): Promise<{ readonly models: ModelInfo[]; readonly error?: string }> {
  const collection = ctx.data.location.model
  try {
    // `list` reads the per-location cache the host fills at boot; syncing only when it is
    // absent avoids a network hop on every open while still distinguishing "not loaded"
    // from a genuinely empty catalog.
    if (force || collection.list(location) === undefined) await collection.sync(location)
    const models = collection.list(location)
    if (models === undefined) throw new Error("模型目录未返回数据")
    return { models: models.filter(isChatModel) }
  } catch (error) {
    return { models: [], error: `无法读取模型列表：${message(error)}` }
  }
}

/** 打开模型配置前重新同步一次目录，覆盖首次加载失败或目录为空的情况。 */
export async function refreshModels(
  ctx: Context,
  location: Location,
): Promise<{ readonly models: ModelInfo[]; readonly error?: string }> {
  return readModels(ctx, location, true)
}

async function readProviders(ctx: Context, location: Location): Promise<ProviderInfo[]> {
  const collection = ctx.data.location.provider
  try {
    if (collection.list(location) === undefined) await collection.sync(location)
    return collection.list(location) ?? []
  } catch {
    return collection.list(location) ?? []
  }
}

export async function setDefaultAgent(
  ctx: Context,
  location: Location,
  enabled: boolean,
): Promise<ModelSelectionResult> {
  return teamPolicy(() => ctx.client, location).setDefault(enabled)
}

export async function setModelFavorite(
  ctx: Context,
  location: Location,
  model: string,
  favorite: boolean,
): Promise<ModelSelectionResult> {
  return teamPolicy(() => ctx.client, location).setFavorite(model, favorite)
}
