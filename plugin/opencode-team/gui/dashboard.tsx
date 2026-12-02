/** @jsxImportSource solid-js */
import type { ModelInfo, ProviderInfo } from "@opencode/client"
import { usePlugin, type Ui } from "@opencode/plugin/gui"
import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show } from "solid-js"

import { errorMessage, type ModelSelectionResult } from "../view/team-policy.ts"
import {
  effectTone,
  filterDashboardGroups,
  parseModelRef,
  resolveModel,
  roleLabel,
  variantsFor,
  type DashboardAgent,
  type DashboardGroup,
  type Feedback,
} from "../view/model.ts"
import {
  draftBaselineSync,
  draftCanSave,
  draftForAgent,
  draftModelRef,
  leaveAfterSave,
  leaveRequest,
  selectDraftModel,
  selectDraftVariant,
  type LeaveRequest,
  type LeaveTarget,
  type ModelDraft,
  type ModelFilter,
} from "./draft.ts"
import { TeamModelEditor } from "./model-picker.tsx"
import {
  Badge,
  Banner,
  ClearConfirm,
  FeedbackLine,
  SearchBox,
  effectLabel,
  toneClass,
} from "./parts.tsx"

export interface TeamDashboardProps {
  readonly location?: string
  readonly loading: boolean
  readonly blocked?: string
  readonly warning?: string
  readonly data?: {
    readonly groups: readonly DashboardGroup[]
    readonly models: readonly ModelInfo[]
    readonly providers: readonly ProviderInfo[]
    readonly modelError?: string
    readonly defaultAgent: boolean
    readonly defaultAgentAvailable: boolean
  }
  readonly busy: boolean
  readonly feedback?: Feedback
  readonly favorites: readonly string[]
  readonly onRefresh?: () => void
  /** 返回服务端回执；“保存并离开”只在该回执确认成功后才切换目标。 */
  readonly onSave: (agent: DashboardAgent, model: string | null) => Promise<ModelSelectionResult>
  readonly onDefaultAgent: (enabled: boolean) => void
  readonly onToggleFavorite: (ref: string, favorite: boolean) => Promise<boolean>
}

export { teamStyles } from "./styles.ts"

export function TeamDashboard(props: TeamDashboardProps) {
  const ui = usePlugin().ui
  const [selectedID, setSelectedID] = createSignal("")
  const [query, setQuery] = createSignal("")
  const [configAgentID, setConfigAgentID] = createSignal<string>()
  const [draft, setDraft] = createSignal<ModelDraft>()
  const [baselineRef, setBaselineRef] = createSignal<string | undefined>()
  const [pendingClearID, setPendingClearID] = createSignal<string>()
  const [clearError, setClearError] = createSignal("")
  const [notice, setNotice] = createSignal<string>()
  const [saving, setSaving] = createSignal(false)
  const [leave, setLeave] = createSignal<LeaveRequest>()
  const [leaveError, setLeaveError] = createSignal("")
  const [favoritesSnapshot, setFavoritesSnapshot] = createSignal<readonly string[]>(props.favorites)
  const [editorQuery, setEditorQuery] = createSignal("")
  const [editorFilter, setEditorFilter] = createSignal<ModelFilter>({ kind: "all" })
  const [short, setShort] = createSignal(false)
  let detailRef: HTMLElement | undefined
  let rootRef: HTMLElement | undefined

  // 面板高度由宿主分配，可能远小于视口；用实际高度决定是否允许外层滚动。
  onMount(() => {
    if (rootRef === undefined || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver((entries) => {
      const height = entries[0]?.contentRect.height ?? 0
      if (height <= 0) return
      // 进入/退出用不同阈值，避免外层滚动改变测量后反复抖动。
      setShort((wasShort) => (wasShort ? height < 660 : height < 620))
    })
    observer.observe(rootRef)
    onCleanup(() => observer.disconnect())
  })

  const models = () => props.data?.models ?? []
  const rows = createMemo(() => (props.data?.groups ?? []).flatMap((group) => group.agents))
  const visibleGroups = createMemo(() => filterDashboardGroups(props.data?.groups ?? [], query()))
  const visibleRows = createMemo(() => visibleGroups().flatMap((group) => group.agents))
  // 选中项按 Agent ID 保留：保存后宿主数据会重建 groups，但 ID 不变时不能跳回第一行。
  const activeID = createMemo(() => {
    const list = visibleRows()
    if (list.length === 0) return ""
    return list.some((agent) => agent.id === selectedID()) ? selectedID() : list[0]!.id
  })
  const selected = createMemo(() => visibleRows().find((agent) => agent.id === activeID()))
  const configAgent = createMemo(() => {
    const id = configAgentID()
    return id === undefined ? undefined : rows().find((agent) => agent.id === id)
  })
  const pendingClear = createMemo(() =>
    pendingClearID() === undefined
      ? undefined
      : rows().find((agent) => agent.id === pendingClearID()),
  )
  const editing = () => (props.blocked === undefined ? configAgent() : undefined)
  const editorBusy = () => props.busy || saving()
  const canSaveDraft = () => {
    const agent = configAgent()
    const value = draft()
    return (
      agent !== undefined &&
      value !== undefined &&
      draftCanSave(value, agent, models(), props.data?.modelError)
    )
  }
  const leaveBusy = () => saving() || props.busy

  createEffect(() => {
    // 编辑中的对象由 configAgentID 绑定；搜索过滤不得改写选中行或换成别的 Agent。
    if (configAgentID() !== undefined) return
    const id = activeID()
    if (id !== "" && id !== selectedID()) setSelectedID(id)
    // 搜索过滤可能在不经过 selectAgent 的情况下换行，确认条不能留到另一个 Agent 上。
    if (pendingClearID() !== undefined && pendingClearID() !== id) setPendingClearID(undefined)
  })

  createEffect(() => {
    const message = notice()
    if (message === undefined) return
    const timer = setTimeout(() => setNotice(undefined), 6000)
    onCleanup(() => clearTimeout(timer))
  })

  createEffect(() => {
    const id = configAgentID()
    if (id === undefined) return
    if (props.data !== undefined && configAgent() === undefined) {
      setConfigAgentID(undefined)
      setDraft(undefined)
      setBaselineRef(undefined)
      setPendingClearID(undefined)
      if (leave() !== undefined) {
        setLeave(undefined)
        setLeaveError("")
        setNotice("正在配置的 Agent 已不在当前团队视图中，已取消离开。")
      } else {
        setNotice("正在配置的 Agent 已不在当前团队视图中，已返回详情。")
      }
    }
  })

  // 服务端基线变化时同步草稿；普通刷新、搜索、主题与收藏不会触发该键的变化。
  createEffect(
    on(
      () => {
        const agent = configAgent()
        if (agent === undefined) return ""
        return `${agent.id}\u0000${agent.known ? "1" : "0"}\u0000${agent.teamModel ?? ""}\u0000${agent.hostModel ?? ""}`
      },
      (key, previous) => {
        if (key === "" || key === previous) return
        const agent = configAgent()
        if (agent === undefined) return
        const next = draftForAgent(agent)
        const nextRef = draftModelRef(next)
        const value = draft()
        const currentRef = value === undefined ? undefined : draftModelRef(value)
        const previousBaseline = baselineRef()
        if (
          draftBaselineSync({
            ...(previousBaseline === undefined ? {} : { baselineRef: previousBaseline }),
            ...(currentRef === undefined ? {} : { draftRef: currentRef }),
            ...(nextRef === undefined ? {} : { nextDraftRef: nextRef }),
          }) === "reset"
        ) {
          setDraft(next)
          setBaselineRef(nextRef)
          return
        }
        setNotice("服务端配置已更新，未保存的模型草稿已保留。")
        setBaselineRef(nextRef)
      },
      { defer: true },
    ),
  )

  createEffect(
    on(
      activeID,
      () => {
        if (detailRef !== undefined) detailRef.scrollTop = 0
      },
      { defer: true },
    ),
  )

  // 离开确认是面板内模态框：Esc 或点击遮罩都等同于“继续编辑”，草稿保留。
  createEffect(() => {
    if (leave() === undefined) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.preventDefault()
      event.stopPropagation()
      stayEditing()
    }
    window.addEventListener("keydown", onKey, true)
    onCleanup(() => window.removeEventListener("keydown", onKey, true))
  })

  // 清除确认是内联的，Esc 只取消确认，不退出模型配置。
  createEffect(() => {
    if (pendingClearID() === undefined || leave() !== undefined) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.preventDefault()
      event.stopPropagation()
      setPendingClearID(undefined)
    }
    window.addEventListener("keydown", onKey, true)
    onCleanup(() => window.removeEventListener("keydown", onKey, true))
  })

  function selectAgent(id: string): void {
    if (configAgentID() === id) return
    if (configAgentID() !== undefined) {
      requestLeave({ kind: "agent", id })
      return
    }
    setNotice(undefined)
    setSelectedID(id)
    if (detailRef !== undefined) detailRef.scrollTop = 0
    // 确认条只对当前选中的 Agent 生效，换行等同于取消误触的清除确认。
    if (pendingClearID() !== id) setPendingClearID(undefined)
  }

  function openModel(agent: DashboardAgent): void {
    if (agent.known !== true || agent.mode === "primary") return
    if (configAgentID() !== undefined) return
    setPendingClearID(undefined)
    setClearError("")
    setNotice(undefined)
    const next = draftForAgent(agent)
    setDraft(next)
    setBaselineRef(draftModelRef(next))
    // 收藏快照只在打开编辑器时取一次，浏览期间的收藏不改变当前列表顺序。
    setFavoritesSnapshot(props.favorites)
    setEditorQuery("")
    setEditorFilter({ kind: "all" })
    setConfigAgentID(agent.id)
    setSelectedID(agent.id)
  }

  function requestClear(agent: DashboardAgent): void {
    if (agent.canRestore !== true || saving()) return
    setClearError("")
    setPendingClearID(agent.id)
  }

  function cancelClear(): void {
    setPendingClearID(undefined)
    setClearError("")
  }

  async function confirmClearNow(): Promise<void> {
    const agent = pendingClear()
    if (agent === undefined || saving()) return
    setSaving(true)
    setClearError("")
    try {
      const result = await props.onSave(agent, null)
      if (!result.saved) {
        setClearError(result.message)
        return
      }
      setPendingClearID(undefined)
      // 不清编辑器与草稿：基线同步会在没有改动时更新，有未保存改动时保留并提示。
    } catch (error) {
      setClearError(`清除失败：${errorMessage(error)}`)
    } finally {
      setSaving(false)
    }
  }

  function requestLeave(target: LeaveTarget): void {
    if (leave() !== undefined || saving()) return
    const agent = configAgent()
    const value = draft()
    if (agent === undefined || value === undefined) {
      applyLeave(target)
      return
    }
    const request = leaveRequest(value, agent, target)
    if (request === undefined) {
      applyLeave(target)
      return
    }
    setNotice(undefined)
    setLeaveError("")
    setPendingClearID(undefined)
    setClearError("")
    setLeave(request)
  }

  /** 继续编辑：保留草稿，只清理离开等待。 */
  function stayEditing(): void {
    setLeave(undefined)
    setLeaveError("")
  }

  function discardChanges(): void {
    if (saving()) return
    const request = leave()
    if (request === undefined) return
    setLeaveError("")
    setLeave(undefined)
    applyLeave(request.target)
  }

  async function saveAndLeave(): Promise<void> {
    const request = leave()
    const agent = configAgent()
    const value = draft()
    if (request === undefined || agent === undefined || value === undefined || saving()) return
    if (!canSaveDraft()) {
      setLeaveError("当前草稿没有可保存的更改，或模型目录不可用。")
      return
    }
    setSaving(true)
    setLeaveError("")
    try {
      const result = await props.onSave(agent, draftModelRef(value)!)
      const decision = leaveAfterSave(request, leave(), result.saved)
      if (decision === "fail") {
        setLeaveError(result.message)
        return
      }
      // 保存过程中关闭确认框：写入已发生，但离开意图作废。
      if (decision === "stay") {
        setNotice("模型已保存；离开已取消。")
        return
      }
      setLeave(undefined)
      applyLeave(request.target)
    } catch (error) {
      setLeaveError(`保存失败：${errorMessage(error)}`)
    } finally {
      setSaving(false)
    }
  }

  /** 目标在刷新后失效时安全回到可用详情，不写入目标。 */
  function applyLeave(target: LeaveTarget): void {
    setPendingClearID(undefined)
    setClearError("")
    setDraft(undefined)
    setBaselineRef(undefined)
    setConfigAgentID(undefined)
    if (target.kind === "back") return
    const next = rows().find((agent) => agent.id === target.id)
    if (next === undefined) {
      setNotice("目标 Agent 已不在当前团队视图中，已返回详情。")
      return
    }
    // 目标被 Agent 搜索过滤掉时清空搜索，避免随后又被可见首行覆盖。
    if (!visibleRows().some((agent) => agent.id === next.id)) setQuery("")
    setSelectedID(next.id)
    if (detailRef !== undefined) detailRef.scrollTop = 0
  }

  async function saveDraft(): Promise<void> {
    const agent = configAgent()
    const value = draft()
    if (agent === undefined || value === undefined || saving()) return
    if (!canSaveDraft()) return
    setSaving(true)
    try {
      await props.onSave(agent, draftModelRef(value)!)
    } catch (error) {
      setNotice(`保存失败：${errorMessage(error)}`)
    } finally {
      setSaving(false)
    }
  }

  const targetLabel = (target: LeaveTarget): string =>
    target.kind === "back"
      ? "确定退出模型配置？"
      : `是否切换到 ${rows().find((agent) => agent.id === target.id)?.name ?? target.id}？`

  return (
    <section
      ref={(el) => (rootRef = el)}
      class={`team-dashboard${short() ? " team-dashboard--short" : ""}`}
      aria-label="Agent 团队"
      aria-busy={props.loading || props.busy || saving()}
    >
      <Show when={props.blocked}>
        {(blocked) => (
          <div class="team-blocked">
            <Banner tone="error" title="无法打开团队面板">
              <p>{blocked()}</p>
            </Banner>
            <Show
              when={props.onRefresh}
              fallback={<p class="team-note">连接或宿主状态变化后会自动重新读取。</p>}
            >
              <ui.Button
                size="small"
                variant="neutral"
                onClick={() => props.onRefresh?.()}
                disabled={props.loading || props.busy}
                busy={props.loading}
              >
                重新读取
              </ui.Button>
            </Show>
          </div>
        )}
      </Show>

      <Show when={!props.blocked}>
        <Show
          when={props.loading && props.data === undefined}
          fallback={
            <Show
              when={props.data}
              fallback={
                <Show when={!props.loading}>
                  <p class="team-empty" role="status">
                    团队数据不可用；连接或宿主状态变化后会自动重新读取。
                  </p>
                </Show>
              }
            >
              {(data) => (
                <>
                  <Show when={props.warning}>
                    {(warning) => (
                      <Banner tone="warning" title="注意">
                        <p>{warning()}</p>
                      </Banner>
                    )}
                  </Show>

                  <Show when={data().modelError}>
                    {(error) => (
                      <Banner tone="warning" title="模型目录不可用">
                        <p>{error()}</p>
                        <p>模型名称回退为原始引用；仍然可以清除团队覆盖。</p>
                        <Show
                          when={props.onRefresh}
                          fallback={<p>连接或宿主状态变化后会自动重新读取模型目录。</p>}
                        >
                          <ui.Button
                            size="small"
                            variant="neutral"
                            onClick={() => props.onRefresh?.()}
                            disabled={props.loading || props.busy}
                            busy={props.loading}
                          >
                            重新读取模型目录
                          </ui.Button>
                        </Show>
                      </Banner>
                    )}
                  </Show>

                  <Show when={notice()}>
                    {(message) => (
                      <p class="team-notice" role="status">
                        {message()}
                      </p>
                    )}
                  </Show>

                  <Show when={props.feedback}>
                    {(feedback) => <FeedbackLine feedback={feedback()} />}
                  </Show>

                  <DefaultAgentRow
                    ui={ui}
                    available={data().defaultAgentAvailable}
                    enabled={data().defaultAgent}
                    busy={props.busy}
                    onToggle={props.onDefaultAgent}
                  />

                  <div class="team-search">
                    <SearchBox
                      value={query()}
                      label="搜索 Agent"
                      placeholder="Agent 名称 / 角色 / 模型…"
                      autofocus
                      onInput={setQuery}
                    />
                    <span class="team-note team-search__count" role="status">
                      <Show
                        when={props.loading}
                        fallback={`${visibleRows().length} / ${rows().length} 个 Agent`}
                      >
                        <ui.Loader size="small" /> 正在读取…
                      </Show>
                    </span>
                  </div>

                  <div class="team-split">
                    <AgentList
                      groups={visibleGroups()}
                      selectedID={configAgentID() ?? activeID()}
                      editingID={configAgentID()}
                      busy={props.busy}
                      onSelect={selectAgent}
                    />
                    <section
                      class={`team-detail${editing() === undefined ? "" : " team-detail--editor"}`}
                      aria-label={editing() === undefined ? "Agent 详情" : "模型配置"}
                      ref={(el) => (detailRef = el)}
                    >
                      <Show
                        when={editing()}
                        fallback={
                          <Show
                            when={selected()}
                            fallback={
                              <p class="team-empty" role="status">
                                选择一个 Agent 查看详情。
                              </p>
                            }
                          >
                            {(agent) => (
                              <AgentDetailBody
                                agent={agent()}
                                models={data().models}
                                {...(data().modelError === undefined
                                  ? {}
                                  : { modelError: data().modelError! })}
                                confirmingClear={pendingClearID() === agent().id}
                                clearError={clearError()}
                                busy={editorBusy()}
                                onConfigure={() => openModel(agent())}
                                onRequestClear={() => requestClear(agent())}
                                onCancelClear={cancelClear}
                                onConfirmClear={() => void confirmClearNow()}
                              />
                            )}
                          </Show>
                        }
                      >
                        {(agent) => (
                          <Show when={draft()}>
                            {(value) => (
                              <TeamModelEditor
                                agent={agent()}
                                draft={value()}
                                models={data().models}
                                providers={data().providers}
                                favorites={props.favorites}
                                favoritesSnapshot={favoritesSnapshot()}
                                query={editorQuery()}
                                filter={editorFilter()}
                                onQuery={setEditorQuery}
                                onFilter={setEditorFilter}
                                onRefreshFavorites={() => setFavoritesSnapshot(props.favorites)}
                                {...(data().modelError === undefined
                                  ? {}
                                  : { modelError: data().modelError! })}
                                loading={props.loading}
                                busy={editorBusy()}
                                saving={saving()}
                                canSave={canSaveDraft()}
                                confirmingClear={pendingClearID() === agent().id}
                                clearError={clearError()}
                                {...(props.onRefresh === undefined ? {} : { onRefresh: props.onRefresh })}
                                onSelectModel={(ref) =>
                                  setDraft((current) =>
                                    current === undefined
                                      ? current
                                      : selectDraftModel(current, agent(), ref, data().models),
                                  )
                                }
                                onSelectVariant={(variant) =>
                                  setDraft((current) =>
                                    current === undefined
                                      ? current
                                      : selectDraftVariant(current, variant),
                                  )
                                }
                                onBack={() => requestLeave({ kind: "back" })}
                                onSave={() => void saveDraft()}
                                onRequestClear={() => requestClear(agent())}
                                onCancelClear={cancelClear}
                                onConfirmClear={() => void confirmClearNow()}
                                onToggleFavorite={props.onToggleFavorite}
                              />
                            )}
                          </Show>
                        )}
                      </Show>
                    </section>
                  </div>
                </>
              )}
            </Show>
          }
        >
          <div class="team-loading" role="status">
            <ui.Loader />
            <span>正在读取团队配置…</span>
          </div>
        </Show>
      </Show>

      <Show when={leave()}>
        {(request) => (
          <div class="team-leave">
            <div class="team-leave__backdrop" onClick={stayEditing} />
            <div
              class="team-leave__panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="team-leave-title"
            >
              <h3 id="team-leave-title" class="team-leave__title">
                未保存的模型配置
              </h3>
              <p class="team-note">
                {rows().find((agent) => agent.id === request().from)?.name ?? request().from}
                {" 有未保存的模型配置。"}
                {targetLabel(request().target)}
              </p>
              <Show when={leaveError()}>
                {(message) => (
                  <p class={toneClass("error")} role="alert">
                    {message()}
                  </p>
                )}
              </Show>
              <div class="team-actions team-leave__actions">
                <ui.Button size="small" variant="neutral" onClick={stayEditing} autofocus>
                  继续编辑
                </ui.Button>
                <ui.Button
                  size="small"
                  variant="danger"
                  onClick={discardChanges}
                  disabled={saving()}
                >
                  放弃更改
                </ui.Button>
                <ui.Button
                  size="small"
                  variant="contrast"
                  onClick={() => void saveAndLeave()}
                  disabled={leaveBusy() || !canSaveDraft()}
                  busy={saving()}
                >
                  保存并离开
                </ui.Button>
              </div>
            </div>
          </div>
        )}
      </Show>
    </section>
  )
}

function DefaultAgentRow(props: {
  readonly ui: Ui
  readonly available: boolean
  readonly enabled: boolean
  readonly busy: boolean
  readonly onToggle: (enabled: boolean) => void
}) {
  const ui = props.ui
  return (
    <div class="team-default">
      <div class="team-default__text">
        <span class="team-default__label">默认代理</span>
        <span class="team-default__target">Orchestrator</span>
        <span
          class={`team-note team-default__meta${props.available ? "" : ` ${toneClass("warning")}`}`}
        >
          {props.available
            ? props.enabled
              ? "新会话默认使用 Orchestrator"
              : "新会话默认代理跟随 OpenCode 配置"
            : "当前不可用，不会修改默认代理"}
        </span>
      </div>
      <Show
        when={props.available}
        fallback={<span class="team-badge team-badge--warning">开关不可用</span>}
      >
        <ui.Switch
          label="新会话默认使用 Orchestrator"
          hideLabel
          checked={props.enabled}
          onChange={props.onToggle}
          disabled={props.busy}
        />
      </Show>
    </div>
  )
}

function AgentList(props: {
  readonly groups: readonly DashboardGroup[]
  readonly selectedID: string
  readonly editingID: string | undefined
  readonly busy: boolean
  readonly onSelect: (id: string) => void
}) {
  return (
    <section class="team-list" aria-label="Agent 列表">
      <div class="team-list__scroll">
        <Show
          when={props.groups.length > 0}
          fallback={
            <p class="team-empty" role="status">
              没有匹配的 Agent。
            </p>
          }
        >
          <For each={props.groups}>
            {(group) => (
              <section class="team-group" aria-label={group.title}>
                <h3
                  class={`team-group__head${group.key === "unavailable" ? " team-group__head--unavailable" : ""}`}
                >
                  <span>{group.title}</span>
                  <span>{group.count}</span>
                </h3>
                <ul class="team-group__list">
                  <For each={group.agents}>
                    {(agent) => (
                      <li>
                        <button
                          type="button"
                          class="team-agent"
                          aria-pressed={agent.id === props.selectedID}
                          aria-current={agent.id === props.editingID ? "true" : undefined}
                          onClick={() => props.onSelect(agent.id)}
                          disabled={props.busy}
                        >
                          <span class="team-agent__line">
                            <span class="team-agent__name">{agent.name}</span>
                            <Show when={agent.source === "team"}>
                              <span class="team-dot" title="团队覆盖" aria-label="团队覆盖" />
                            </Show>
                          </span>
                          <span class="team-agent__model" title={agent.modelLabel}>
                            {agent.modelParts.model}
                          </span>
                          <Show when={agent.modelParts.provider || agent.modelParts.variant}>
                            <span class="team-agent__meta">
                              <Show when={agent.modelParts.provider}>
                                {(provider) => <span>{provider()}</span>}
                              </Show>
                              <Show when={agent.modelParts.variant}>
                                {(variant) => <span>· {variant()}</span>}
                              </Show>
                            </span>
                          </Show>
                        </button>
                      </li>
                    )}
                  </For>
                </ul>
              </section>
            )}
          </For>
        </Show>
      </div>
    </section>
  )
}

function staleVariantOf(agent: DashboardAgent, models: readonly ModelInfo[]): string | undefined {
  if (agent.effectiveModel === undefined) return undefined
  const parsed = parseModelRef(agent.effectiveModel)
  if (parsed === undefined || parsed.variant === undefined) return undefined
  const model = resolveModel(models, `${parsed.providerID}/${parsed.id}`)
  if (model === undefined) return undefined
  return variantsFor(model).includes(parsed.variant) ? undefined : parsed.variant
}

function missingModelOf(agent: DashboardAgent, models: readonly ModelInfo[]): boolean {
  if (agent.effectiveModel === undefined) return false
  const parsed = parseModelRef(agent.effectiveModel)
  if (parsed === undefined) return false
  return resolveModel(models, `${parsed.providerID}/${parsed.id}`) === undefined
}

function AgentDetailBody(props: {
  readonly agent: DashboardAgent
  readonly models: readonly ModelInfo[]
  readonly modelError?: string
  readonly confirmingClear: boolean
  readonly clearError: string
  readonly busy: boolean
  readonly onConfigure: () => void
  readonly onRequestClear: () => void
  readonly onCancelClear: () => void
  readonly onConfirmClear: () => void
}) {
  const ui = usePlugin().ui
  const staleVariant = createMemo(() =>
    props.modelError === undefined ? staleVariantOf(props.agent, props.models) : undefined,
  )
  const missingModel = createMemo(
    () => props.modelError === undefined && missingModelOf(props.agent, props.models),
  )

  return (
    <>
      <header class="team-detail__head">
        <div class="team-detail__text">
          <h2 class="team-detail__title">{props.agent.name}</h2>
          <p class="team-mono team-faint">
            {props.agent.id} · {props.agent.known ? roleLabel(props.agent.mode) : "当前不可见"}
          </p>
        </div>
        <div class="team-detail__badges">
          <Badge
            text={props.agent.known ? props.agent.configBadge : "旧覆盖"}
            tone={props.agent.known ? props.agent.configTone : "warning"}
          />
        </div>
      </header>

      <Show when={!props.agent.known}>
        <p class="team-tone--warning" role="status">
          该 Agent 已不在团队视图中，只能清除旧覆盖；模型目录不可用时也仍然可以清除。
        </p>
      </Show>

      <div class="team-model">
        <span class="team-model__label" title={props.agent.modelLabel}>
          {props.agent.modelLabel}
        </span>
        <span class="team-note">
          来源：{props.agent.sourceLabel} · 变体：{props.agent.variantLabel}
        </span>
        <Show when={props.agent.modelRefLabel}>
          {(ref) => (
            <span class="team-mono team-faint" title={ref()}>
              {ref()}
            </span>
          )}
        </Show>
        <Show when={props.agent.source === "team" && props.agent.known}>
          <span class="team-note">
            团队覆盖优先于 Agent 配置
            {props.agent.hostModel === undefined ? "" : `（${props.agent.hostModel}）`}；清除后回到
            Agent 配置或原生状态。
          </span>
        </Show>
        <Show when={props.agent.mode === "primary"}>
          <span class="team-note">
            主代理模型由 OpenCode 会话选择，团队策略只覆盖子代理；此处只读。
          </span>
        </Show>
        <Show when={props.agent.mode === "primary" && props.agent.canRestore}>
          <span class="team-note">
            该 Agent 存在团队覆盖；主代理在 Desktop 中只读，可在 TUI 的 /team 面板中清除。
          </span>
        </Show>
        <Show when={missingModel()}>
          <span class="team-tone--warning" role="status">
            模型目录中没有当前生效模型；详情保留原始引用，可在模型配置中选择新模型，或清除团队覆盖。
          </span>
        </Show>
        <Show when={staleVariant()}>
          {(variant) => (
            <span class="team-tone--warning" role="status">
              当前生效 Variant「{variant()}」已不在模型目录中。请重新配置并明确选择 Variant
              后再保存，避免静默改为默认。
            </span>
          )}
        </Show>

        <div class="team-actions team-model__actions">
          <Show when={props.agent.canConfigure}>
            <ui.Button
              size="small"
              variant="contrast"
              onClick={props.onConfigure}
              disabled={props.busy || props.confirmingClear}
            >
              配置模型
            </ui.Button>
          </Show>
          <Show when={props.agent.canRestore && props.agent.mode !== "primary"}>
            <ui.Button
              size="small"
              variant="ghost-muted"
              onClick={props.onRequestClear}
              disabled={props.busy || props.confirmingClear}
            >
              恢复原生
            </ui.Button>
          </Show>
        </div>

        <Show when={props.confirmingClear}>
          <ClearConfirm
            agent={props.agent}
            busy={props.busy}
            error={props.clearError}
            onConfirm={props.onConfirmClear}
            onCancel={props.onCancelClear}
          />
        </Show>
      </div>

      <section class="team-section" aria-label="角色职责">
        <h3 class="team-section__title">角色职责</h3>
        <p class="team-note">{props.agent.description ?? "宿主未提供角色说明。"}</p>
      </section>

      <details class="team-fold" aria-label="权限摘要" open>
        <summary class="team-fold__summary">
          <span class="team-fold__arrow" aria-hidden="true"></span>
          权限摘要
          <span class="team-note">
            允许 {props.agent.permissions.allow} · 询问 {props.agent.permissions.ask} · 拒绝{" "}
            {props.agent.permissions.deny}
          </span>
        </summary>
        <div class="team-fold__body">
          <p class="team-note">
            允许 <span class={toneClass("neutral")}>{props.agent.permissions.allow}</span> · 询问{" "}
            <span class={toneClass("warning")}>{props.agent.permissions.ask}</span> · 拒绝{" "}
            <span class={toneClass("error")}>{props.agent.permissions.deny}</span>（共{" "}
            {props.agent.permissions.total} 条生效规则）
          </p>
          <p class="team-note">
            默认规则：
            {props.agent.permissions.defaultEffect === undefined
              ? "未设置（宿主按 ask 处理）"
              : `*/* ${effectLabel(props.agent.permissions.defaultEffect)}`}
          </p>
          <Show when={props.agent.permissions.highlights.length > 0}>
            <ul class="team-permission-list">
              <For each={props.agent.permissions.highlights}>
                {(rule) => (
                  <li class="team-permission">
                    <span class={`team-permission__effect ${toneClass(effectTone(rule.effect))}`}>
                      {effectLabel(rule.effect)}
                    </span>
                    <span>
                      {rule.action} {rule.resource}
                    </span>
                  </li>
                )}
              </For>
            </ul>
          </Show>
          <p class="team-note">
            规则效果摘要，不是权限沙箱；Shell 仍可能写文件。需要硬限制时请配置 Agent 权限。
          </p>
        </div>
      </details>

      <details class="team-fold" aria-label="System Prompt" open>
        <summary class="team-fold__summary">
          <span class="team-fold__arrow" aria-hidden="true"></span>
          System Prompt <span class="team-faint">只读</span>
        </summary>
        <div class="team-fold__body">
          <Show
            when={props.agent.prompt.available}
            fallback={
              <p class="team-tone--warning" role="status">
                {props.agent.prompt.reason}
              </p>
            }
          >
            <pre
              class="team-prompt"
              tabindex="0"
              aria-label={`${props.agent.name} 的 System Prompt`}
            >
              {props.agent.prompt.text}
            </pre>
          </Show>
        </div>
      </details>
    </>
  )
}
