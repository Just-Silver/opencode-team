import plugin from "@opencode/plugin"
import ui from "@opencode/ui"

import { batchTargets, canApplyBatch, toggleBatchTarget, toggleVisibleBatchTargets } from "./batch.ts"
import { renderTeamPanel, type DashboardActions, type RenderEnv } from "./dashboard.ts"
import { desktopTeam, missingLocation } from "./data.ts"
import {
  activeIDFor,
  allRows,
  baselineKeyOf,
  canSaveDraftFor,
  configAgentFor,
  visibleRowsFor,
} from "./derive.ts"
import {
  batchDraftReady,
  batchModelRef,
  draftBaselineSync,
  draftDirty,
  draftForAgent,
  draftModelRef,
  emptyBatchDraft,
  leaveAfterSave,
  leaveRequest,
  selectBatchModel,
  selectBatchVariant,
  selectDraftModel,
  selectDraftVariant,
  type LeaveTarget,
  type ModelFilter,
} from "./draft.ts"
import { feedbackDismissMs, type DashboardAgent } from "./model.ts"
import { errorMessage, type ModelSelectionResult } from "./policy.ts"
import { newController, sameTeamScope, sessionScopeChanged, type ControllerState } from "./state.ts"

export default plugin.defineWindow((ctx) => {
  const Sessions = ctx.GetService("Sessions")
  const Server = ctx.GetService("Server")
  const Layout = ctx.GetService("Layout")

  const changed = ctx.CreateSignal()
  const agentFilter = ctx.CreateEditor("")
  const modelFilter = ctx.CreateEditor("")
  const targetFilter = ctx.CreateEditor("")
  const editors = { agent: agentFilter, model: modelFilter, target: targetFilter }
  let active: ControllerState | undefined

  function isCurrent(ctrl: ControllerState): boolean {
    return !ctrl.disposed && active === ctrl
  }

  function fire(): void {
    changed.Fire()
  }

  function cancelFeedbackTimer(ctrl: ControllerState): void {
    if (ctrl.feedbackTimer !== undefined) {
      task.cancel(ctrl.feedbackTimer)
      ctrl.feedbackTimer = undefined
    }
  }

  function clearFeedback(ctrl: ControllerState): void {
    cancelFeedbackTimer(ctrl)
    ctrl.feedback = undefined
  }

  function setFeedback(ctrl: ControllerState, feedback: { readonly tone: ModelSelectionResult["tone"]; readonly message: string; readonly announcedByDialog?: boolean }): void {
    if (!isCurrent(ctrl)) return
    cancelFeedbackTimer(ctrl)
    const next = { tone: feedback.tone, message: feedback.message }
    ctrl.feedback = next
    const delay = feedbackDismissMs(next.tone)
    if (delay > 0) {
      ctrl.feedbackTimer = task.delay(delay / 1000, () => {
        if (!isCurrent(ctrl)) return
        if (ctrl.feedback === next) {
          ctrl.feedback = undefined
          ctrl.feedbackTimer = undefined
          fire()
        }
      })
    }
    fire()
  }

  function disposeController(ctrl: ControllerState): void {
    if (ctrl.disposed) return
    ctrl.disposed = true
    ctrl.attempt++
    cancelFeedbackTimer(ctrl)
    if (active === ctrl) active = undefined
  }

  function resetEditors(): void {
    if (agentFilter.Text() !== "") agentFilter.SetText("")
    if (modelFilter.Text() !== "") modelFilter.SetText("")
    if (targetFilter.Text() !== "") targetFilter.SetText("")
  }

  function scopeOf(ctrl: ControllerState): { directory: string; server?: string } {
    return {
      directory: ctrl.directory,
      ...(ctrl.server === undefined ? {} : { server: ctrl.server }),
    }
  }

  function apiFor(ctrl: ControllerState) {
    return desktopTeam(Server, scopeOf(ctrl))
  }

  function syncBaseline(ctrl: ControllerState): { warning?: string } {
    const id = ctrl.configAgentID
    if (id === undefined) return {}
    const agent = configAgentFor(ctrl)
    if (agent === undefined) {
      const hadLeave = ctrl.leave !== undefined
      ctrl.configAgentID = undefined
      ctrl.draft = undefined
      ctrl.baselineRef = undefined
      ctrl.configBaselineKey = undefined
      ctrl.pendingClearID = undefined
      ctrl.leave = undefined
      ctrl.leaveAnnouncement = ""
      return {
        warning: hadLeave
          ? "正在配置的 Agent 已不在当前团队视图中，已取消离开。"
          : "正在配置的 Agent 已不在当前团队视图中，已返回详情。",
      }
    }
    const key = baselineKeyOf(agent)
    if (key === ctrl.configBaselineKey) return {}
    const next = draftForAgent(agent)
    const nextRef = draftModelRef(next)
    const value = ctrl.draft
    const currentRef = value === undefined ? undefined : draftModelRef(value)
    const previousBaseline = ctrl.baselineRef
    const decision = draftBaselineSync({
      ...(previousBaseline === undefined ? {} : { baselineRef: previousBaseline }),
      ...(currentRef === undefined ? {} : { draftRef: currentRef }),
      ...(nextRef === undefined ? {} : { nextDraftRef: nextRef }),
    })
    ctrl.configBaselineKey = key
    if (decision === "reset") {
      ctrl.draft = next
      ctrl.baselineRef = nextRef
      return {}
    }
    ctrl.baselineRef = nextRef
    return { warning: "服务端配置已更新，未保存的模型草稿已保留。" }
  }

  function loadController(ctrl: ControllerState): void {
    if (!isCurrent(ctrl)) return
    const attempt = ++ctrl.attempt
    ctrl.loading = true
    ctrl.blocked = undefined
    fire()
    const api = apiFor(ctrl)
    task.spawn(async () => {
      let result
      try {
        result = await api.load()
      } catch (error) {
        if (!isCurrent(ctrl) || attempt !== ctrl.attempt) return
        ctrl.loading = false
        ctrl.blocked = `同步团队数据失败：${errorMessage(error)}`
        ctrl.data = undefined
        fire()
        return
      }
      if (!isCurrent(ctrl) || attempt !== ctrl.attempt) return
      ctrl.loading = false
      if (result.kind === "blocked") {
        ctrl.blocked = result.message
        ctrl.data = undefined
        fire()
        return
      }
      ctrl.blocked = undefined
      ctrl.data = result.data
      const sync = syncBaseline(ctrl)
      fire()
      if (sync.warning !== undefined) setFeedback(ctrl, { tone: "warning", message: sync.warning })
    })
  }

  function ensureActive(sessionId: string, directory: string): ControllerState {
    const session = Sessions.Get(sessionId)
    const dir = session?.directory?.trim() || directory?.trim() || ""
    const server = session?.serverId
    const key = `${server ?? ""}\u0000${sessionId}\u0000${dir}`
    if (active !== undefined && !active.disposed) {
      if (active.key === key) return active
      if (sameTeamScope(active, dir, server)) {
        active.key = key
        active.sessionId = sessionId
        return active
      }
      disposeController(active)
    }
    const ctrl = newController({
      key,
      sessionId,
      directory: dir,
      ...(server === undefined ? {} : { server }),
    })
    active = ctrl
    resetEditors()
    ctrl.favoritesSnapshot = []
    ctrl.lastModelQuery = ""
    if (dir === "") {
      ctrl.loading = false
      ctrl.blocked = missingLocation
      ctrl.data = undefined
      fire()
      return ctrl
    }
    loadController(ctrl)
    return ctrl
  }

  function refreshFavoriteGroups(ctrl: ControllerState, announce: boolean): void {
    if (!isCurrent(ctrl) || ctrl.data === undefined) return
    ctrl.favoritesSnapshot = [...ctrl.data.favorites]
    if (announce) {
      setFeedback(ctrl, { tone: "success", message: "收藏分组已刷新。" })
    } else {
      fire()
    }
  }

  async function mutate(
    ctrl: ControllerState,
    run: () => Promise<ModelSelectionResult>,
    background = false,
  ): Promise<ModelSelectionResult> {
    const base = ctrl.data
    if (!isCurrent(ctrl) || base === undefined || ctrl.busy) {
      return { saved: false, tone: "info", message: "当前无法提交，请稍后重试。" }
    }
    const baseAttempt = ctrl.attempt
    if (!background) ctrl.busy = true
    clearFeedback(ctrl)
    fire()
    try {
      const result = await run()
      if (!isCurrent(ctrl) || ctrl.attempt !== baseAttempt) {
        return { saved: false, tone: "warning", message: "团队数据已刷新，请基于最新配置重试。" }
      }
      if (result.saved) {
        const latest = ctrl.data ?? base
        ctrl.data = {
          ...latest,
          overrides: result.models ?? latest.overrides,
          defaultAgent: result.defaultAgent ?? latest.defaultAgent,
          favorites: result.favorites ?? latest.favorites,
        }
        syncBaseline(ctrl)
      }
      return result
    } catch (error) {
      return { saved: false, tone: "error", message: `保存失败：${errorMessage(error)}` }
    } finally {
      if (!background && isCurrent(ctrl)) ctrl.busy = false
      fire()
    }
  }

  async function saveAgent(
    ctrl: ControllerState,
    agent: DashboardAgent,
    model: string | null,
  ): Promise<ModelSelectionResult> {
    const latest = allRows(ctrl).find((entry) => entry.id === agent.id)
    if (
      latest === undefined ||
      (model === null ? !latest.canRestore : !latest.canConfigure || ctrl.data?.modelError !== undefined)
    ) {
      return {
        saved: false,
        tone: "info",
        message: "当前 Agent 或模型目录不允许这次写入。",
      }
    }
    return mutate(ctrl, () => apiFor(ctrl).save(latest, model))
  }

  function applyLeave(ctrl: ControllerState, target: LeaveTarget): void {
    ctrl.pendingClearID = undefined
    ctrl.draft = undefined
    ctrl.baselineRef = undefined
    ctrl.configBaselineKey = undefined
    ctrl.configAgentID = undefined
    ctrl.leave = undefined
    ctrl.leaveAnnouncement = ""
    if (target.kind === "batch") {
      startBatch(ctrl)
      return
    }
    if (target.kind === "back") {
      fire()
      return
    }
    const next = allRows(ctrl).find((agent) => agent.id === target.id)
    if (next === undefined) {
      setFeedback(ctrl, { tone: "warning", message: "目标 Agent 已不在当前团队视图中，已返回详情。" })
      return
    }
    if (!visibleRowsFor(ctrl, agentFilter.Text()).some((agent) => agent.id === next.id)) {
      agentFilter.SetText("")
    }
    ctrl.selectedID = next.id
    fire()
  }

  function startBatch(ctrl: ControllerState): void {
    ctrl.leave = undefined
    ctrl.pendingClearID = undefined
    ctrl.configAgentID = undefined
    ctrl.draft = undefined
    ctrl.baselineRef = undefined
    ctrl.configBaselineKey = undefined
    ctrl.batchDraft = emptyBatchDraft()
    ctrl.batchSelected = []
    ctrl.favoritesSnapshot = [...(ctrl.data?.favorites ?? [])]
    ctrl.optimistic = {}
    ctrl.editorFilter = { kind: "all" }
    if (modelFilter.Text() !== "") modelFilter.SetText("")
    if (targetFilter.Text() !== "") targetFilter.SetText("")
    ctrl.lastModelQuery = ""
    ctrl.batchStep = "model"
    fire()
    task.defer(() => {
      if (isCurrent(ctrl) && ctrl.batchStep === "model") modelFilter.Focus()
    })
  }

  const actions: DashboardActions = {
    refresh() {
      const ctrl = active
      if (ctrl === undefined || ctrl.busy) return
      clearFeedback(ctrl)
      loadController(ctrl)
    },

    selectAgent(id) {
      const ctrl = active
      if (ctrl === undefined || ctrl.batchStep !== undefined) return
      if (ctrl.configAgentID === id) return
      if (ctrl.configAgentID !== undefined) {
        actions.requestLeave({ kind: "agent", id })
        return
      }
      ctrl.selectedID = id
      if (ctrl.pendingClearID !== id) ctrl.pendingClearID = undefined
      fire()
    },

    openModel(agent) {
      const ctrl = active
      if (ctrl === undefined || agent.known !== true || agent.mode === "primary") return
      if (ctrl.configAgentID !== undefined || ctrl.data === undefined) return
      ctrl.pendingClearID = undefined
      const next = draftForAgent(agent)
      ctrl.draft = next
      ctrl.baselineRef = draftModelRef(next)
      ctrl.configBaselineKey = baselineKeyOf(agent)
      ctrl.favoritesSnapshot = [...ctrl.data.favorites]
      ctrl.optimistic = {}
      ctrl.editorFilter = { kind: "all" }
      if (modelFilter.Text() !== "") modelFilter.SetText("")
      if (targetFilter.Text() !== "") targetFilter.SetText("")
      ctrl.lastModelQuery = ""
      ctrl.configAgentID = agent.id
      ctrl.selectedID = agent.id
      fire()
      task.defer(() => {
        if (isCurrent(ctrl)) modelFilter.Focus()
      })
    },

    requestClear(agent) {
      const ctrl = active
      if (ctrl === undefined || agent.canRestore !== true || ctrl.saving || ctrl.busy) return
      ctrl.pendingClearID = agent.id
      fire()
    },

    cancelClear() {
      const ctrl = active
      if (ctrl === undefined) return
      ctrl.pendingClearID = undefined
      fire()
    },

    confirmClear() {
      const ctrl = active
      if (ctrl === undefined || ctrl.pendingClearID === undefined || ctrl.saving) return
      const agent = allRows(ctrl).find((entry) => entry.id === ctrl.pendingClearID)
      if (agent === undefined) return
      const value = ctrl.draft
      const keepsDraft = ctrl.configAgentID === agent.id && value !== undefined && draftDirty(value, agent)
      ctrl.saving = true
      fire()
      void (async () => {
        try {
          const result = await saveAgent(ctrl, agent, null)
          if (!isCurrent(ctrl)) return
          if (result.saved && keepsDraft) {
            setFeedback(ctrl, { tone: "warning", message: `${result.message}。未保存的模型草稿已保留。` })
          } else {
            setFeedback(ctrl, result)
          }
          if (!result.saved) return
          ctrl.pendingClearID = undefined
          fire()
        } catch (error) {
          if (isCurrent(ctrl)) {
            setFeedback(ctrl, { tone: "error", message: `清除失败：${errorMessage(error)}` })
          }
        } finally {
          if (isCurrent(ctrl)) {
            ctrl.saving = false
            fire()
          }
        }
      })()
    },

    requestLeave(target) {
      const ctrl = active
      if (ctrl === undefined || ctrl.leave !== undefined || ctrl.saving) return
      const agent = configAgentFor(ctrl)
      const value = ctrl.draft
      if (agent === undefined || value === undefined) {
        applyLeave(ctrl, target)
        return
      }
      const request = leaveRequest(value, agent, target)
      if (request === undefined) {
        applyLeave(ctrl, target)
        return
      }
      ctrl.pendingClearID = undefined
      ctrl.leaveAnnouncement = ""
      ctrl.leave = request
      fire()
    },

    stayEditing() {
      const ctrl = active
      if (ctrl === undefined) return
      ctrl.leave = undefined
      ctrl.leaveAnnouncement = ""
      fire()
    },

    discardChanges() {
      const ctrl = active
      if (ctrl === undefined || ctrl.saving) return
      const request = ctrl.leave
      if (request === undefined) return
      ctrl.leave = undefined
      applyLeave(ctrl, request.target)
    },

    saveAndLeave() {
      const ctrl = active
      if (ctrl === undefined) return
      const request = ctrl.leave
      const agent = configAgentFor(ctrl)
      const value = ctrl.draft
      if (request === undefined || agent === undefined || value === undefined || ctrl.saving) return
      const reportFailure = (feedback: { readonly tone: "info" | "success" | "warning" | "error"; readonly message: string }) => {
        if (!isCurrent(ctrl)) return
        if (ctrl.leave === request) {
          ctrl.leaveAnnouncement = feedback.message
          setFeedback(ctrl, { ...feedback, announcedByDialog: true })
        } else {
          setFeedback(ctrl, feedback)
        }
      }
      if (!canSaveDraftFor(ctrl)) {
        reportFailure({ tone: "warning", message: "当前草稿没有可保存的更改，或模型目录不可用。" })
        return
      }
      ctrl.leaveAnnouncement = ""
      ctrl.saving = true
      fire()
      void (async () => {
        try {
          const result = await saveAgent(ctrl, agent, draftModelRef(value)!)
          if (!isCurrent(ctrl)) return
          const decision = leaveAfterSave(request, ctrl.leave, result.saved)
          if (decision === "fail") {
            reportFailure(result)
            return
          }
          if (decision === "stay") {
            setFeedback(ctrl, { tone: "success", message: "模型已保存；离开已取消。" })
            return
          }
          setFeedback(ctrl, result)
          ctrl.leave = undefined
          ctrl.leaveAnnouncement = ""
          applyLeave(ctrl, request.target)
        } catch (error) {
          reportFailure({ tone: "error", message: `保存失败：${errorMessage(error)}` })
        } finally {
          if (isCurrent(ctrl)) {
            ctrl.saving = false
            fire()
          }
        }
      })()
    },

    saveDraft() {
      const ctrl = active
      if (ctrl === undefined) return
      const agent = configAgentFor(ctrl)
      const value = ctrl.draft
      if (agent === undefined || value === undefined || ctrl.saving) return
      if (!canSaveDraftFor(ctrl)) return
      ctrl.saving = true
      fire()
      void (async () => {
        try {
          const result = await saveAgent(ctrl, agent, draftModelRef(value)!)
          setFeedback(ctrl, result)
        } catch (error) {
          setFeedback(ctrl, { tone: "error", message: `保存失败：${errorMessage(error)}` })
        } finally {
          if (isCurrent(ctrl)) {
            ctrl.saving = false
            fire()
          }
        }
      })()
    },

    requestBatch() {
      const ctrl = active
      if (ctrl === undefined || ctrl.busy || ctrl.saving || ctrl.batchStep !== undefined) return
      if (batchTargets(allRows(ctrl)).length === 0) {
        setFeedback(ctrl, { tone: "info", message: "当前没有可批量配置的子代理。" })
        return
      }
      if (ctrl.configAgentID !== undefined) {
        actions.requestLeave({ kind: "batch" })
        return
      }
      startBatch(ctrl)
    },

    closeBatch() {
      const ctrl = active
      if (ctrl === undefined || ctrl.saving) return
      ctrl.batchStep = undefined
      ctrl.batchDraft = undefined
      ctrl.batchSelected = []
      if (targetFilter.Text() !== "") targetFilter.SetText("")
      fire()
    },

    backToBatchModel() {
      const ctrl = active
      if (ctrl === undefined || ctrl.saving || ctrl.batchStep !== "targets") return
      ctrl.batchStep = "model"
      fire()
      task.defer(() => {
        if (isCurrent(ctrl) && ctrl.batchStep === "model") modelFilter.Focus()
      })
    },

    goBatchTargets() {
      const ctrl = active
      if (ctrl === undefined || !ctrl.data || ctrl.saving) return
      const ready = batchDraftReady(ctrl.batchDraft ?? emptyBatchDraft(), ctrl.data.models, ctrl.data.modelError)
      if (batchTargets(allRows(ctrl)).length === 0 || !ready) return
      ctrl.batchStep = "targets"
      fire()
      task.defer(() => {
        if (isCurrent(ctrl) && ctrl.batchStep === "targets") targetFilter.Focus()
      })
    },

    goBatchConfirm() {
      const ctrl = active
      if (ctrl === undefined || !ctrl.data || ctrl.busy || ctrl.saving) return
      const rows = allRows(ctrl)
      const selected = new Set(ctrl.batchSelected)
      const ready = batchDraftReady(ctrl.batchDraft ?? emptyBatchDraft(), ctrl.data.models, ctrl.data.modelError)
      if (!canApplyBatch(rows, selected) || !ready) return
      ctrl.batchStep = "confirm"
      fire()
    },

    toggleBatch(id) {
      const ctrl = active
      if (ctrl === undefined || ctrl.saving) return
      ctrl.batchSelected = [...toggleBatchTarget(new Set(ctrl.batchSelected), id)]
      fire()
    },

    toggleBatchVisible() {
      const ctrl = active
      if (ctrl === undefined || ctrl.saving) return
      const rows = allRows(ctrl).filter((agent) => agent.canConfigure)
      const query = targetFilter.Text()
      const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
      const visible = rows.filter((agent) => tokens.every((token) => agent.searchText.includes(token)))
      ctrl.batchSelected = [
        ...toggleVisibleBatchTargets(new Set(ctrl.batchSelected), visible),
      ]
      fire()
    },

    pruneBatchSelection() {
      const ctrl = active
      if (ctrl === undefined || ctrl.saving) return
      const available = new Set(batchTargets(allRows(ctrl)).map((agent) => agent.id))
      ctrl.batchSelected = ctrl.batchSelected.filter((id) => available.has(id))
      fire()
    },

    applyBatch() {
      const ctrl = active
      if (ctrl === undefined) return
      const value = ctrl.batchDraft
      const ref = value === undefined ? undefined : batchModelRef(value)
      if (ctrl.batchStep !== "confirm" || ctrl.busy || ctrl.saving || ref === undefined) return
      const rows = allRows(ctrl)
      const selected = new Set(ctrl.batchSelected)
      const ready = batchDraftReady(value ?? emptyBatchDraft(), ctrl.data?.models ?? [], ctrl.data?.modelError)
      if (!canApplyBatch(rows, selected) || !ready) {
        setFeedback(ctrl, { tone: "warning", message: "已选子代理或模型已失效，请返回重新选择。" })
        return
      }
      const targets = batchTargets(rows).filter((agent) => selected.has(agent.id))
      if (targets.length === 0) return
      ctrl.saving = true
      fire()
      void (async () => {
        try {
          const result = await mutate(ctrl, () => apiFor(ctrl).saveBatch(targets, ref))
          if (!isCurrent(ctrl)) return
          if (!result.saved) {
            setFeedback(ctrl, result)
            return
          }
          ctrl.batchStep = undefined
          ctrl.batchDraft = undefined
          ctrl.batchSelected = []
          if (targetFilter.Text() !== "") targetFilter.SetText("")
          setFeedback(ctrl, { tone: "success", message: `已更新 ${targets.length} 个子代理` })
        } catch (error) {
          if (isCurrent(ctrl)) {
            setFeedback(ctrl, { tone: "error", message: `批量保存失败：${errorMessage(error)}` })
          }
        } finally {
          if (isCurrent(ctrl)) {
            ctrl.saving = false
            fire()
          }
        }
      })()
    },

    selectModel(ref, batch) {
      const ctrl = active
      if (ctrl === undefined || ctrl.data === undefined) return
      if (batch) {
        if (ctrl.batchDraft === undefined) return
        ctrl.batchDraft = selectBatchModel(ctrl.batchDraft, ref)
      } else {
        const agent = configAgentFor(ctrl)
        if (agent === undefined || ctrl.draft === undefined) return
        ctrl.draft = selectDraftModel(ctrl.draft, agent, ref, ctrl.data.models)
      }
      fire()
    },

    selectVariant(variant, batch) {
      const ctrl = active
      if (ctrl === undefined) return
      if (batch) {
        if (ctrl.batchDraft === undefined) return
        ctrl.batchDraft = selectBatchVariant(ctrl.batchDraft, variant)
      } else {
        if (ctrl.draft === undefined) return
        ctrl.draft = selectDraftVariant(ctrl.draft, variant)
      }
      fire()
    },

    setEditorFilter(filter: ModelFilter) {
      const ctrl = active
      if (ctrl === undefined) return
      ctrl.editorFilter = filter
      ctrl.optimistic = {}
      ctrl.favoritesSnapshot = [...(ctrl.data?.favorites ?? [])]
      fire()
    },

    refreshFavoriteGroups(announce) {
      const ctrl = active
      if (ctrl === undefined) return
      refreshFavoriteGroups(ctrl, announce)
    },

    toggleFavorite(ref, favorite) {
      const ctrl = active
      if (ctrl === undefined || ctrl.data === undefined || ctrl.busy || ctrl.saving) return
      ctrl.optimistic = { ...ctrl.optimistic, [ref]: favorite }
      fire()
      void (async () => {
        const result = await mutate(ctrl, () => apiFor(ctrl).favorite(ref, favorite), true)
        if (!isCurrent(ctrl)) return
        const optimistic = { ...ctrl.optimistic }
        delete optimistic[ref]
        ctrl.optimistic = optimistic
        fire()
        setFeedback(ctrl, result.saved
          ? {
              tone: "success",
              message: favorite ? "已加入收藏，可在「收藏」筛选中查看。" : "已取消收藏。",
            }
          : result)
      })()
    },

    setDefaultAgent(enabled) {
      const ctrl = active
      if (ctrl === undefined || ctrl.data === undefined) return
      const available = ctrl.data.agentsSupported && ctrl.data.agents.some((agent) =>
        agent.id === "orchestrator" && agent.hidden !== true && agent.mode !== "subagent"
      )
      if (!available) return
      void (async () => {
        const result = await mutate(ctrl, () => apiFor(ctrl).setDefault(enabled))
        if (isCurrent(ctrl)) setFeedback(ctrl, result)
      })()
    },

    setDetailOpen(section, open) {
      const ctrl = active
      if (ctrl === undefined) return
      ctrl.detailOpen = { ...ctrl.detailOpen, [section]: open }
      fire()
    },

    escape() {
      const ctrl = active
      if (ctrl === undefined || ctrl.saving) return
      if (ctrl.leave !== undefined) {
        actions.stayEditing()
        return
      }
      if (ctrl.pendingClearID !== undefined) {
        actions.cancelClear()
        return
      }
      if (ctrl.batchStep === "confirm") {
        ctrl.batchStep = "targets"
        fire()
        return
      }
      if (ctrl.batchStep === "targets") {
        ctrl.batchStep = "model"
        fire()
        task.defer(() => {
          if (isCurrent(ctrl) && ctrl.batchStep === "model") modelFilter.Focus()
        })
        return
      }
      if (ctrl.batchStep === "model") actions.closeBatch()
    },
  }

  function escapeFromEditor(): void {
    const ctrl = active
    if (ctrl === undefined) return
    if (
      ctrl.configAgentID === undefined &&
      ctrl.leave === undefined &&
      ctrl.batchStep === undefined &&
      ctrl.pendingClearID === undefined
    ) return
    actions.escape()
  }

  function escapeSearch(editor: Editor): void {
    const ctrl = active
    if (ctrl?.saving === true) return
    if (ctrl !== undefined && (ctrl.leave !== undefined || ctrl.pendingClearID !== undefined)) {
      actions.escape()
      return
    }
    if (editor.Text() !== "") editor.SetText("")
    else escapeFromEditor()
  }

  agentFilter.Changed.Connect(() => {
    const ctrl = active
    if (ctrl === undefined || ctrl.disposed) return
    if (ctrl.configAgentID === undefined && ctrl.leave === undefined && ctrl.batchStep === undefined) {
      const visible = visibleRowsFor(ctrl, agentFilter.Text())
      const activeID = activeIDFor(visible, ctrl.selectedID)
      if (activeID !== "" && activeID !== ctrl.selectedID) ctrl.selectedID = activeID
      if (ctrl.pendingClearID !== undefined && ctrl.pendingClearID !== activeID) ctrl.pendingClearID = undefined
    }
    fire()
  })
  agentFilter.KeyPressed.Connect((key) => {
    if (key !== "Escape") return
    escapeSearch(agentFilter)
  })

  modelFilter.Changed.Connect(() => {
    const ctrl = active
    if (ctrl === undefined || ctrl.disposed) return
    const query = modelFilter.Text()
    if (ctrl.lastModelQuery.trim() !== "" && query.trim() === "") {
      refreshFavoriteGroups(ctrl, false)
    }
    ctrl.lastModelQuery = query
    fire()
  })
  modelFilter.KeyPressed.Connect((key) => {
    if (key !== "Escape") return
    escapeSearch(modelFilter)
  })

  targetFilter.Changed.Connect(() => {
    fire()
  })
  targetFilter.KeyPressed.Connect((key) => {
    if (key !== "Escape") return
    escapeSearch(targetFilter)
  })

  Sessions.RoutedChanged.Connect((session) => {
    if (session === undefined || session === null) {
      if (active !== undefined) {
        disposeController(active)
        fire()
      }
      return
    }
    if (Layout.PanelState("team", session.id) === "closed") {
      if (active !== undefined) {
        disposeController(active)
        fire()
      }
      return
    }
    ensureActive(session.id, session.directory)
  })

  Sessions.Changed.Connect((session) => {
    const ctrl = active
    if (ctrl === undefined || ctrl.disposed || session.id !== ctrl.sessionId) return
    if (sessionScopeChanged(ctrl, session, Sessions.Get(session.id))) {
      const open = Layout.PanelState("team", session.id) !== "closed"
      disposeController(ctrl)
      fire()
      if (open) ensureActive(session.id, session.directory)
    }
  })

  Server.Connected.Connect((connected) => {
    const ctrl = active
    if (ctrl === undefined || ctrl.disposed) return
    if (!connected) {
      ctrl.attempt++
      ctrl.loading = false
      ctrl.blocked = "OpenCode 服务端连接已断开，重新连接后将自动刷新。"
      ctrl.data = undefined
      fire()
      return
    }
    if (ctrl.loading) return
    loadController(ctrl)
  })

  ctx.Disposing.Connect(() => {
    if (active !== undefined) disposeController(active)
  })

  const env: RenderEnv = { actions, editors }

  ctx.AddPanel({
    id: "team",
    title: "Team",
    description: "查看 Agent 详情，配置子代理模型、思考强度与默认代理",
    icon: "team",
    width: 740,
    order: 40,
    launcher: false,
    mobile: { title: "Team", order: 60, kind: "menu", icon: "team" },
    render(view, props) {
      const ctrl = active !== undefined && !active.disposed && active.sessionId === props.sessionId
        ? active
        : undefined
      // Editor.Version() 随文本、选区与焦点变化，字段的焦点/光标状态属于渲染结果，必须进入版本；
      // 否则 Memo 命中会复用旧字段状态，导致光标闪烁和焦点无法切换。会话/目录不放进版本：
      // 同一目录的父会话与子代理页共用控制器，路由切换无需重建整棵树。
      const version = [
        props.width,
        props.height,
        agentFilter.Version(),
        modelFilter.Version(),
        targetFilter.Version(),
        changed.Version(),
      ].join(":")
      return view.Memo("team-panel", version, () => renderTeamPanel(view, props, ctrl, env))
    },
    onFocus(props) {
      const ctrl = ensureActive(props.sessionId, props.directory)
      if (ctrl.configAgentID !== undefined) {
        task.defer(() => {
          if (isCurrent(ctrl) && ctrl.configAgentID !== undefined) modelFilter.Focus()
        })
      } else if (ctrl.batchStep === undefined) {
        task.defer(() => {
          if (isCurrent(ctrl) && ctrl.configAgentID === undefined && ctrl.batchStep === undefined) {
            agentFilter.Focus()
          }
        })
      }
    },
    onClose(props) {
      if (active !== undefined && active.sessionId === props.sessionId) {
        disposeController(active)
        fire()
      }
    },
  })

  ctx.AddSlot({
    id: "team-header",
    at: "session.header",
    order: 40,
    render(view, props) {
      if (props.active !== true || props.sessionId === undefined || props.sessionId === "") return null
      const sessionId = props.sessionId
      return ui.iconButton({
        key: "team-header-open",
        icon: "team",
        label: "团队管理",
        help: "团队管理",
        helpSide: "bottom",
        size: "small",
        variant: "ghost",
        onPress: view.Handler(() => {
          Layout.OpenPanel("team", { sessionId })
        }),
      })
    },
  })

  ctx.AddMenuItem({
    id: "team",
    menu: "session.panel",
    title: "Team",
    icon: "team",
    order: 30,
    when(sessionId) {
      return sessionId !== "" && Sessions.Get(sessionId) !== null
    },
    opened(sessionId) {
      return sessionId !== "" && Layout.PanelState("team", sessionId) !== "closed"
    },
    run(sessionId) {
      const target = sessionId !== undefined && sessionId !== ""
        ? sessionId
        : Sessions.Routed()?.id
      Layout.OpenPanel("team", target === undefined ? undefined : { sessionId: target })
    },
  })

  const routed = Sessions.Routed()
  if (routed !== null && routed !== undefined && Layout.PanelState("team", routed.id) !== "closed") {
    ensureActive(routed.id, routed.directory)
  }
})
