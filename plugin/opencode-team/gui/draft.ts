import type { ModelInfo, ProviderInfo } from "@opencode/client"

import {
  buildModelRef,
  parseModelRef,
  providerLabel,
  resolveModel,
  variantForSelection,
  variantsFor,
  type DashboardAgent,
  type ModelGroup,
} from "../view/model.ts"

/**
 * Desktop 模型编辑草稿：只绑定 Agent ID，与搜索、过滤和列表顺序无关。
 * 显式选择（explicit）与自动落点分开记录，避免把打开面板时的首选项当成用户改动。
 */
export interface ModelDraft {
  readonly agentID: string
  readonly baseRef: string
  readonly variant?: string
  readonly explicit: boolean
  readonly variantChosen: boolean
}

export interface CurrentModel {
  readonly base?: string
  readonly variant?: string
}

export function currentModelOf(agent: DashboardAgent): CurrentModel {
  const parsed = agent.effectiveModel === undefined ? undefined : parseModelRef(agent.effectiveModel)
  if (parsed === undefined) return {}
  return {
    base: `${parsed.providerID}/${parsed.id}`,
    ...(parsed.variant === undefined ? {} : { variant: parsed.variant }),
  }
}

export function draftForAgent(agent: DashboardAgent): ModelDraft {
  const current = currentModelOf(agent)
  if (current.base === undefined) {
    return { agentID: agent.id, baseRef: "", explicit: false, variantChosen: false }
  }
  return {
    agentID: agent.id,
    baseRef: current.base,
    ...(current.variant === undefined ? {} : { variant: current.variant }),
    explicit: true,
    variantChosen: false,
  }
}

/** 重复点击当前候选不重置 Variant；回到当前生效模型时只恢复仍然合法的 Variant。 */
export function selectDraftModel(
  draft: ModelDraft,
  agent: DashboardAgent,
  baseRef: string,
  models: readonly ModelInfo[],
): ModelDraft {
  if (baseRef === draft.baseRef) return draft
  const current = currentModelOf(agent)
  const variant = variantForSelection(
    resolveModel(models, baseRef),
    current.base,
    current.variant,
    baseRef,
  )
  return {
    agentID: draft.agentID,
    baseRef,
    ...(variant === undefined ? {} : { variant }),
    explicit: true,
    variantChosen: false,
  }
}

export function selectDraftVariant(draft: ModelDraft, variant: string | undefined): ModelDraft {
  return {
    ...draft,
    ...(variant === undefined ? { variant: undefined } : { variant }),
    variantChosen: true,
  }
}

export function draftModelRef(draft: ModelDraft): string | undefined {
  if (!draft.explicit || draft.baseRef === "") return undefined
  return buildModelRef(draft.baseRef, draft.variant)
}

export interface BatchModelDraft {
  readonly baseRef: string
  readonly variant?: string
  readonly explicit: boolean
}

export function emptyBatchDraft(): BatchModelDraft {
  return { baseRef: "", explicit: false }
}

export function selectBatchModel(draft: BatchModelDraft, baseRef: string): BatchModelDraft {
  if (baseRef === draft.baseRef) return draft
  // 换模型时丢弃旧 Variant，避免把上一个模型的强度带到新模型。
  return { baseRef, explicit: true }
}

export function selectBatchVariant(
  draft: BatchModelDraft,
  variant: string | undefined,
): BatchModelDraft {
  return {
    ...draft,
    ...(variant === undefined ? { variant: undefined } : { variant }),
  }
}

export function batchModelRef(draft: BatchModelDraft): string | undefined {
  if (!draft.explicit || draft.baseRef === "") return undefined
  return buildModelRef(draft.baseRef, draft.variant)
}

export function batchDraftReady(
  draft: BatchModelDraft,
  models: readonly ModelInfo[],
  modelError: string | undefined,
): boolean {
  if (modelError !== undefined || !draft.explicit || draft.baseRef === "") return false
  const model = resolveModel(models, draft.baseRef)
  if (model === undefined) return false
  return draft.variant === undefined || variantsFor(model).includes(draft.variant)
}

export function draftDirty(draft: ModelDraft, agent: DashboardAgent): boolean {
  if (!draft.explicit || draft.baseRef === "") return false
  const current = currentModelOf(agent)
  if (current.base === undefined) return true
  return (
    draft.baseRef !== current.base ||
    (draft.variant ?? undefined) !== (current.variant ?? undefined)
  )
}

/** 当前生效 Variant 已从目录移除时，必须让用户显式选择，不能静默保存成默认。 */
export function currentVariantRemoved(
  agent: DashboardAgent,
  models: readonly ModelInfo[],
  modelError: string | undefined,
): boolean {
  if (modelError !== undefined) return false
  const current = currentModelOf(agent)
  if (current.base === undefined || current.variant === undefined) return false
  const model = resolveModel(models, current.base)
  if (model === undefined) return false
  return !variantsFor(model).includes(current.variant)
}

export function draftNeedsVariantChoice(
  draft: ModelDraft,
  agent: DashboardAgent,
  models: readonly ModelInfo[],
  modelError: string | undefined,
): boolean {
  const current = currentModelOf(agent)
  return (
    draft.explicit &&
    draft.baseRef !== "" &&
    draft.baseRef === current.base &&
    currentVariantRemoved(agent, models, modelError) &&
    !draft.variantChosen
  )
}

export function draftCanSave(
  draft: ModelDraft,
  agent: DashboardAgent,
  models: readonly ModelInfo[],
  modelError: string | undefined,
): boolean {
  if (!agent.known || !agent.canConfigure || modelError !== undefined) return false
  if (!draft.explicit || draft.baseRef === "" || resolveModel(models, draft.baseRef) === undefined) {
    return false
  }
  if (draftNeedsVariantChoice(draft, agent, models, modelError)) return false
  return draftDirty(draft, agent)
}

export type LeaveTarget =
  | { readonly kind: "agent"; readonly id: string }
  | { readonly kind: "back" }
  | { readonly kind: "batch" }

export interface LeaveRequest {
  readonly from: string
  readonly target: LeaveTarget
}

export function leaveRequest(
  draft: ModelDraft,
  agent: DashboardAgent,
  target: LeaveTarget,
): LeaveRequest | undefined {
  return draftDirty(draft, agent) ? { from: agent.id, target } : undefined
}

export type LeaveAfterSave = "apply" | "stay" | "fail"

export type DraftSync = "reset" | "preserve"

/**
 * 基线变化时区分“用户没编辑过”和“用户改过草稿”：
 * 草稿仍等于旧基线，或已经等于新基线（刚保存回写），都直接收敛；
 * 只有相对旧基线发生改动时才保留，避免清除覆盖后产生幻影 dirty。
 */
export function draftBaselineSync(input: {
  readonly baselineRef?: string
  readonly draftRef?: string
  readonly nextDraftRef?: string
}): DraftSync {
  if (input.draftRef === input.nextDraftRef) return "reset"
  if (input.draftRef === input.baselineRef) return "reset"
  return "preserve"
}

/**
 * “保存并离开”只在服务端确认成功、且确认框仍属于同一次请求时才切换目标。
 * 用户在保存过程中关闭确认框时，写入已经发生，但离开意图作废。
 */
export function leaveAfterSave(
  request: LeaveRequest,
  pending: LeaveRequest | undefined,
  saved: boolean,
): LeaveAfterSave {
  if (!saved) return "fail"
  return pending === request ? "apply" : "stay"
}

export type ModelFilter =
  | { readonly kind: "all" }
  | { readonly kind: "favorites" }
  | { readonly kind: "provider"; readonly providerID: string }

export function modelFilterValue(filter: ModelFilter): string {
  // 宿主 Select 把空字符串当成“未选中”，收起时不显示标签，所以“全部”用显式哨兵。
  if (filter.kind === "all") return "__all__"
  if (filter.kind === "favorites") return "__favorites__"
  return filter.providerID
}

export function modelFilterFromValue(value: string): ModelFilter {
  if (value === "" || value === "__all__") return { kind: "all" }
  if (value === "__favorites__") return { kind: "favorites" }
  return { kind: "provider", providerID: value }
}

/** Provider 筛选只影响可见列表，不参与候选解析。 */
export function filterModelGroups(
  groups: readonly ModelGroup[],
  filter: ModelFilter,
): ModelGroup[] {
  if (filter.kind === "all") return [...groups]
  if (filter.kind === "favorites") return groups.filter((group) => group.favoriteGroup === true)
  return groups.filter((group) => !group.favoriteGroup && group.providerID === filter.providerID)
}

export function providerFilterOptions(
  models: readonly ModelInfo[],
  providers: readonly ProviderInfo[],
): { readonly value: string; readonly label: string }[] {
  const seen = new Set<string>()
  for (const model of models) seen.add(model.providerID)
  return [...seen]
    .map((providerID) => ({ value: providerID, label: providerLabel(providers, providerID) }))
    .toSorted((left, right) => left.label.localeCompare(right.label) || left.value.localeCompare(right.value))
}
