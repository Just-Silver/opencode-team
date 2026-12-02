/** @jsxImportSource solid-js */
import type { ModelInfo, ProviderInfo } from "@opencode/client"
import { usePlugin, type Ui } from "@opencode/plugin/gui"
import { createEffect, createMemo, createSignal, For, on, Show } from "solid-js"

import {
  effectTone,
  filterDashboardGroups,
  parseModelRef,
  resolveModel,
  roleLabel,
  settingsRowVisible,
  variantsFor,
  type DashboardAgent,
  type DashboardGroup,
  type Feedback,
} from "../view/model.ts"
import { TeamModelPicker } from "./model-picker.tsx"
import { Badge, Banner, ClearConfirm, FeedbackLine, effectLabel, toneClass } from "./parts.tsx"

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
  readonly onSave: (agent: DashboardAgent, model: string | null) => void
  readonly onDefaultAgent: (enabled: boolean) => void
  readonly onToggleFavorite: (ref: string) => void
}

export { teamStyles } from "./styles.ts"

export function TeamDashboard(props: TeamDashboardProps) {
  const ui = usePlugin().ui
  const [selectedID, setSelectedID] = createSignal("")
  const [query, setQuery] = createSignal("")
  const [configAgentID, setConfigAgentID] = createSignal<string>()
  const [pendingClearID, setPendingClearID] = createSignal<string>()
  let detailRef: HTMLElement | undefined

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
  const settingsVisible = () =>
    settingsRowVisible(query(), { hasAgents: visibleRows().length > 0 })

  createEffect(() => {
    const id = activeID()
    if (id !== "" && id !== selectedID()) setSelectedID(id)
    // 搜索过滤可能在不经过 selectAgent 的情况下换行，确认条不能留到另一个 Agent 上。
    if (pendingClearID() !== undefined && pendingClearID() !== id) setPendingClearID(undefined)
  })

  createEffect(() => {
    const id = configAgentID()
    if (id === undefined) return
    if (props.data !== undefined && configAgent() === undefined) setConfigAgentID(undefined)
  })

  createEffect(
    on(
      activeID,
      () => {
        if (detailRef !== undefined) detailRef.scrollTop = 0
      },
      { defer: true },
    ),
  )

  function selectAgent(id: string): void {
    setSelectedID(id)
    if (detailRef !== undefined) detailRef.scrollTop = 0
    // 确认条只对当前选中的 Agent 生效，换行等同于取消误触的清除确认。
    if (pendingClearID() !== id) setPendingClearID(undefined)
  }

  function openModel(agent: DashboardAgent): void {
    if (agent.known !== true || agent.mode === "primary") return
    setPendingClearID(undefined)
    setConfigAgentID(agent.id)
  }

  function requestClear(agent: DashboardAgent): void {
    if (agent.canRestore !== true) return
    setPendingClearID(agent.id)
  }

  function confirmClearNow(): void {
    const agent = pendingClear()
    setPendingClearID(undefined)
    if (agent !== undefined) props.onSave(agent, null)
  }

  return (
    <Show
      when={!props.blocked ? configAgent() : undefined}
      fallback={
        <section
          class="team-dashboard"
          aria-label="Agent 团队"
          aria-busy={props.loading || props.busy}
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
                              fallback={
                                <p>连接或宿主状态变化后会自动重新读取模型目录。</p>
                              }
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

                      <Show when={settingsVisible()}>
                        <DefaultAgentRow
                          ui={ui}
                          available={data().defaultAgentAvailable}
                          enabled={data().defaultAgent}
                          busy={props.busy}
                          onToggle={props.onDefaultAgent}
                        />
                      </Show>

                      <div class="team-search">
                        <ui.TextInput
                          class="team-search__input"
                          label="搜索 Agent"
                          type="search"
                          value={query()}
                          onInput={setQuery}
                          placeholder="Agent 名称 / 角色 / 模型…"
                          autofocus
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

                      <div class="team-body">
                        <AgentList
                          groups={visibleGroups()}
                          selectedID={activeID()}
                          busy={props.busy}
                          onSelect={selectAgent}
                        />
                        <section
                          class="team-detail"
                          aria-label="Agent 详情"
                          ref={(el) => (detailRef = el)}
                        >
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
                              />
                            )}
                          </Show>
                        </section>
                      </div>

                      <footer class="team-footer">
                        <Show when={pendingClear()}>
                          {(agent) => (
                            <ClearConfirm
                              agent={agent()}
                              busy={props.busy}
                              onConfirm={confirmClearNow}
                              onCancel={() => setPendingClearID(undefined)}
                            />
                          )}
                        </Show>
                        <Show when={props.feedback}>
                          {(feedback) => <FeedbackLine feedback={feedback()} />}
                        </Show>
                        <div class="team-actions">
                          <ui.Button
                            size="small"
                            variant="contrast"
                            onClick={() => {
                              const agent = selected()
                              if (agent !== undefined) openModel(agent)
                            }}
                            disabled={
                              props.busy ||
                              pendingClear() !== undefined ||
                              selected()?.canConfigure !== true
                            }
                          >
                            配置模型
                          </ui.Button>
                          <ui.Button
                            size="small"
                            variant="danger"
                            onClick={() => {
                              const agent = selected()
                              if (agent !== undefined) requestClear(agent)
                            }}
                            disabled={
                              props.busy ||
                              pendingClear() !== undefined ||
                              selected()?.canRestore !== true
                            }
                          >
                            恢复原生
                          </ui.Button>
                        </div>
                      </footer>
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
        </section>
      }
    >
      {(agent) => (
        <Show when={props.data}>
          {(data) => (
            <TeamModelPicker
              agent={agent()}
              models={data().models}
              providers={data().providers}
              favorites={props.favorites}
              {...(data().modelError === undefined
                ? {}
                : { modelError: data().modelError! })}
              loading={props.loading}
              busy={props.busy}
              {...(props.feedback === undefined ? {} : { feedback: props.feedback })}
              {...(props.onRefresh === undefined ? {} : { onRefresh: props.onRefresh })}
              onBack={() => setConfigAgentID(undefined)}
              onSave={(model) => props.onSave(agent(), model)}
              onToggleFavorite={props.onToggleFavorite}
            />
          )}
        </Show>
      )}
    </Show>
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
                          onClick={() => props.onSelect(agent.id)}
                          disabled={props.busy}
                        >
                          <span class="team-agent__line">
                            <span class="team-agent__name">{agent.name}</span>
                            <span class="team-agent__badges">
                              <Badge text={agent.known ? roleLabel(agent.mode) : "当前不可见"} />
                              <Badge
                                text={agent.known ? agent.configTag : "旧覆盖"}
                                tone={agent.known ? agent.configTone : "warning"}
                              />
                            </span>
                          </span>
                          <span
                            class="team-agent__line team-agent__line--model"
                            title={agent.modelLabel}
                          >
                            <Show when={agent.modelParts.provider}>
                              {(provider) => (
                                <span class="team-agent__provider">{provider()}</span>
                              )}
                            </Show>
                            <span class="team-agent__model">{agent.modelParts.model}</span>
                            <Show when={agent.modelParts.variant}>
                              {(variant) => (
                                <span class="team-agent__variant">· {variant()}</span>
                              )}
                            </Show>
                          </span>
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
}) {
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
          <p class="team-mono team-faint">{props.agent.id}</p>
        </div>
        <div class="team-detail__badges">
          <Badge text={props.agent.known ? roleLabel(props.agent.mode) : "当前不可见"} />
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
        <span class="team-model__label">{props.agent.modelLabel}</span>
        <span class="team-note">
          来源：{props.agent.sourceLabel} · 变体：{props.agent.variantLabel}
        </span>
        <Show when={props.agent.effectiveModel}>
          {(ref) => <span class="team-mono team-faint">{ref()}</span>}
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
      </div>

      <section class="team-section" aria-label="角色职责">
        <h3 class="team-section__title">角色职责</h3>
        <p class="team-note">{props.agent.description ?? "宿主未提供角色说明。"}</p>
      </section>

      <section class="team-section" aria-label="权限摘要">
        <h3 class="team-section__title">权限摘要</h3>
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
      </section>

      <section class="team-section" aria-label="System Prompt">
        <h3 class="team-section__title">
          System Prompt <span class="team-faint">（只读）</span>
        </h3>
        <Show
          when={props.agent.prompt.available}
          fallback={
            <p class="team-tone--warning" role="status">
              {props.agent.prompt.reason}
            </p>
          }
        >
          <pre class="team-prompt" tabindex="0" aria-label={`${props.agent.name} 的 System Prompt`}>
            {props.agent.prompt.text}
          </pre>
        </Show>
      </section>
    </>
  )
}
