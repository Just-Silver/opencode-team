import assert from "node:assert/strict"
import { test } from "node:test"

import {
  currentModelOf,
  currentVariantRemoved,
  draftCanSave,
  draftBaselineSync,
  draftDirty,
  draftForAgent,
  draftModelRef,
  draftNeedsVariantChoice,
  filterModelGroups,
  leaveAfterSave,
  leaveRequest,
  modelFilterFromValue,
  modelFilterValue,
  providerFilterOptions,
  selectDraftModel,
  selectDraftVariant,
} from "../plugin/opencode-team/gui/draft.ts"
import { sameTeamScope, sessionScopeChanged } from "../plugin/opencode-team/gui/state.ts"
import {
  buildDashboardGroups,
  modelGroups,
  type DashboardAgent,
  type DashboardAgentInput,
} from "../plugin/opencode-team/gui/model.ts"

const ALPHA = {
  id: "alpha",
  providerID: "provider-a",
  name: "Alpha",
  type: "chat",
  variants: [{ id: "high" }, { id: "low" }],
}
const BETA = { id: "beta", providerID: "provider-b", name: "Beta", type: "chat" }
const SOLO = { id: "solo", providerID: "provider-b", name: "Solo", type: "chat", variants: [] }

const PROVIDERS = [
  { id: "provider-a", name: "Provider A" },
  { id: "provider-b", name: "Provider B" },
]

const AGENTS: readonly DashboardAgentInput[] = [
  { id: "orchestrator", name: "Orchestrator", mode: "primary", known: true },
  { id: "general", name: "General", mode: "subagent", known: true },
  { id: "qa", name: "QA", mode: "subagent", known: true },
]

function agent(id: string, overrides: Record<string, string> = {}): DashboardAgent {
  const groups = buildDashboardGroups(AGENTS, overrides, [ALPHA, BETA, SOLO], PROVIDERS)
  const found = groups.flatMap((group) => group.agents).find((entry) => entry.id === id)
  assert.ok(found, `Agent ${id} 应在面板中`)
  return found
}

test("打开配置不改写服务端基线：当前模型是参考值，不算待保存", () => {
  const general = agent("general", { general: "provider-a/alpha#high" })
  const draft = draftForAgent(general)
  assert.equal(draft.baseRef, "provider-a/alpha")
  assert.equal(draft.variant, "high")
  assert.equal(draft.explicit, true)
  assert.equal(draftDirty(draft, general), false)
  assert.equal(draftCanSave(draft, general, [ALPHA, BETA, SOLO], undefined), false)
  assert.equal(draftModelRef(draft), "provider-a/alpha#high")
})

test("没有独立模型的 Agent 必须显式选择，自动候选不能当作用户选择", () => {
  const qa = agent("qa")
  const empty = draftForAgent(qa)
  assert.equal(empty.baseRef, "")
  assert.equal(empty.explicit, false)
  assert.equal(draftCanSave(empty, qa, [ALPHA, BETA, SOLO], undefined), false)

  const chosen = selectDraftModel(empty, qa, "provider-b/beta", [ALPHA, BETA, SOLO])
  assert.equal(chosen.explicit, true)
  assert.equal(chosen.baseRef, "provider-b/beta")
  assert.equal(chosen.variant, undefined)
  assert.equal(draftDirty(chosen, qa), true)
  assert.equal(draftCanSave(chosen, qa, [ALPHA, BETA, SOLO], undefined), true)
})

test("重复点击当前候选不重置 Variant，切走再切回只恢复仍然合法的 Variant", () => {
  const general = agent("general", { general: "provider-a/alpha#high" })
  const draft = draftForAgent(general)

  assert.equal(selectDraftModel(draft, general, "provider-a/alpha", [ALPHA, BETA, SOLO]), draft)

  const moved = selectDraftModel(draft, general, "provider-b/beta", [ALPHA, BETA, SOLO])
  assert.equal(moved.variant, undefined)
  assert.equal(draftDirty(moved, general), true)

  const back = selectDraftModel(moved, general, "provider-a/alpha", [ALPHA, BETA, SOLO])
  assert.equal(back.variant, "high")
  assert.equal(draftDirty(back, general), false)
})

test("当前 Variant 已从目录移除时不回填、不允许静默保存，必须显式重选", () => {
  const general = agent("general", { general: "provider-a/alpha#removed" })
  const draft = draftForAgent(general)
  assert.equal(draft.variant, "removed")
  assert.equal(currentVariantRemoved(general, [ALPHA, BETA, SOLO], undefined), true)
  assert.equal(draftNeedsVariantChoice(draft, general, [ALPHA, BETA, SOLO], undefined), true)
  assert.equal(draftCanSave(draft, general, [ALPHA, BETA, SOLO], undefined), false)

  const defaulted = selectDraftVariant(draft, undefined)
  assert.equal(draftNeedsVariantChoice(defaulted, general, [ALPHA, BETA, SOLO], undefined), false)
  assert.equal(draftCanSave(defaulted, general, [ALPHA, BETA, SOLO], undefined), true)
})

test("主代理与目录不可用的 Agent 没有可保存路径，只能清除旧覆盖", () => {
  const orchestrator = agent("orchestrator")
  const primaryDraft = selectDraftModel(
    draftForAgent(orchestrator),
    orchestrator,
    "provider-a/alpha",
    [ALPHA, BETA, SOLO],
  )
  assert.equal(draftCanSave(primaryDraft, orchestrator, [ALPHA, BETA, SOLO], undefined), false)

  const removed = agent("removed", { removed: "provider-a/alpha" })
  const removedDraft = draftForAgent(removed)
  assert.equal(removed.known, false)
  assert.equal(removed.canRestore, true)
  assert.equal(draftCanSave(removedDraft, removed, [ALPHA, BETA, SOLO], undefined), false)

  const brokenCatalog = agent("general", { general: "provider-a/alpha" })
  assert.equal(
    draftCanSave(draftForAgent(brokenCatalog), brokenCatalog, [], "无法读取模型列表"),
    false,
  )
})

test("搜索与 Provider 筛选只改可见列表，不覆盖候选与 Variant", () => {
  const general = agent("general", { general: "provider-a/alpha#high" })
  const draft = selectDraftModel(draftForAgent(general), general, "provider-b/beta", [
    ALPHA,
    BETA,
    SOLO,
  ])

  const visible = modelGroups([ALPHA, BETA, SOLO], PROVIDERS, "Alpha", [], "provider-a/alpha")
  assert.deepEqual(
    visible.flatMap((group) => group.models.map((model) => model.id)),
    ["alpha"],
  )
  assert.equal(draft.baseRef, "provider-b/beta")
  assert.equal(draftModelRef(draft), "provider-b/beta")

  const favorites = filterModelGroups(
    modelGroups([ALPHA, BETA, SOLO], PROVIDERS, "", ["provider-b/beta"], undefined),
    { kind: "favorites" },
  )
  assert.equal(favorites.length, 1)
  assert.deepEqual(favorites[0]!.models.map((model) => model.id), ["beta"])

  const providerOnly = filterModelGroups(
    modelGroups([ALPHA, BETA, SOLO], PROVIDERS, "", ["provider-b/beta"], undefined),
    modelFilterFromValue("provider-a"),
  )
  assert.deepEqual(providerOnly.map((group) => group.providerID), ["provider-a"])
  assert.equal(modelFilterValue({ kind: "favorites" }), "__favorites__")
  assert.notEqual(modelFilterValue({ kind: "all" }), "")
  assert.deepEqual(modelFilterFromValue(modelFilterValue({ kind: "all" })), { kind: "all" })
  assert.deepEqual(modelFilterFromValue(modelFilterValue({ kind: "favorites" })), { kind: "favorites" })
})

test("Provider 筛选选项来自真实目录，使用 Provider 名称而不是硬编码列表", () => {
  assert.deepEqual(providerFilterOptions([ALPHA, BETA, SOLO], PROVIDERS), [
    { value: "provider-a", label: "Provider A" },
    { value: "provider-b", label: "Provider B" },
  ])
})

test("离开请求记录来源 Agent 与目标，只有真实改动才拦截", () => {
  const general = agent("general", { general: "provider-a/alpha#high" })
  const clean = draftForAgent(general)
  assert.equal(leaveRequest(clean, general, { kind: "agent", id: "qa" }), undefined)

  const dirty = selectDraftModel(clean, general, "provider-b/beta", [ALPHA, BETA, SOLO])
  assert.deepEqual(leaveRequest(dirty, general, { kind: "agent", id: "qa" }), {
    from: "general",
    target: { kind: "agent", id: "qa" },
  })
  assert.deepEqual(leaveRequest(dirty, general, { kind: "back" }), {
    from: "general",
    target: { kind: "back" },
  })
  // 保存并离开提交的是来源 Agent 的草稿，而不是目标行。
  assert.equal(currentModelOf(general).base, "provider-a/alpha")
  assert.equal(draftModelRef(dirty), "provider-b/beta")
})

test("基线变化按旧基线判断：未编辑时收敛，改过草稿才保留", () => {
  const base = "provider-a/alpha#high"
  // 清除覆盖：草稿仍等于旧基线，不能当成用户改动。
  assert.equal(
    draftBaselineSync({ baselineRef: base, draftRef: base }),
    "reset",
  )
  // 普通保存回写：草稿已等于新基线。
  assert.equal(
    draftBaselineSync({ baselineRef: base, draftRef: "provider-b/beta", nextDraftRef: "provider-b/beta" }),
    "reset",
  )
  // 外部写入且用户没改过草稿：跟随新基线。
  assert.equal(
    draftBaselineSync({ baselineRef: base, draftRef: base, nextDraftRef: "provider-b/beta" }),
    "reset",
  )
  // 用户改过草稿：保留。
  assert.equal(
    draftBaselineSync({ baselineRef: base, draftRef: "provider-b/beta", nextDraftRef: base }),
    "preserve",
  )
  // 无模型 Agent：所有引用都为空，直接收敛。
  assert.equal(draftBaselineSync({}), "reset")
  // 链式外部写入：baselineRef 已推进到上一个新值，草稿仍不同，继续保留。
  assert.equal(
    draftBaselineSync({ baselineRef: "provider-a/beta", draftRef: "provider-b/beta", nextDraftRef: "provider-a/gamma" }),
    "preserve",
  )
})

test("保存并离开只在成功回执且请求仍有效时切换目标", () => {
  const request = {
    from: "general",
    target: { kind: "agent", id: "qa" },
  } as const
  assert.equal(leaveAfterSave(request, request, true), "apply")
  assert.equal(leaveAfterSave(request, request, false), "fail")
  // 保存过程中用户关闭了确认框：写入已发生，但离开意图作废。
  assert.equal(leaveAfterSave(request, undefined, true), "stay")
})

test("无 Variant 模型与默认 Variant 保存语义一致", () => {
  const qa = agent("qa")
  const chosen = selectDraftModel(draftForAgent(qa), qa, "provider-b/solo", [ALPHA, BETA, SOLO])
  assert.equal(draftModelRef(chosen), "provider-b/solo")
  assert.equal(draftCanSave(chosen, qa, [ALPHA, BETA, SOLO], undefined), true)

  const general = agent("general", { general: "provider-a/alpha#high" })
  const defaulted = selectDraftVariant(draftForAgent(general), undefined)
  assert.equal(draftModelRef(defaulted), "provider-a/alpha")
  assert.equal(draftDirty(defaulted, general), true)
  assert.equal(draftCanSave(defaulted, general, [ALPHA, BETA, SOLO], undefined), true)
})

test("同一目录与服务端的不同会话复用团队面板状态，跨目录或服务端才重建", () => {
  const ctrl = { directory: "E:/project", server: "local" }
  assert.equal(sameTeamScope(ctrl, "E:/project", "local"), true)
  assert.equal(sameTeamScope(ctrl, "E:/other", "local"), false)
  assert.equal(sameTeamScope(ctrl, "E:/project", "remote"), false)
})

test("会话消息更新的事件摘要缺少服务端身份时，同一会话不重建团队面板", () => {
  const ctrl = { directory: "E:/project", server: "local" }
  const eventSummary = { directory: "E:/project" }
  const live = { directory: "E:/project", serverId: "local" }

  assert.equal(sessionScopeChanged(ctrl, eventSummary, live), false)
  assert.equal(sessionScopeChanged(ctrl, { directory: "E:/other" }, { directory: "E:/other", serverId: "local" }), true)
  assert.equal(sessionScopeChanged(ctrl, eventSummary, { directory: "E:/project", serverId: "remote" }), true)
})
