/** @jsxImportSource solid-js */
import type { ModelInfo, ProviderInfo } from "@opencode/client"
import { usePlugin } from "@opencode/plugin/gui"
import { createEffect, createMemo, createSignal, For, on, Show } from "solid-js"

import {
  formatContextWindow,
  formatModelPrice,
  modelGroups,
  modelRefOf,
  providerLabel,
  resolveModel,
  variantsFor,
  type DashboardAgent,
} from "../view/model.ts"
import {
  currentModelOf,
  currentVariantRemoved,
  draftDirty,
  draftNeedsVariantChoice,
  filterModelGroups,
  modelFilterFromValue,
  modelFilterValue,
  providerFilterOptions,
  type ModelDraft,
  type ModelFilter,
} from "./draft.ts"
import { Banner, SearchBox, restoreMessage, toneClass } from "./parts.tsx"

export interface TeamModelEditorProps {
  readonly agent: DashboardAgent
  readonly draft: ModelDraft
  readonly models: readonly ModelInfo[]
  readonly providers: readonly ProviderInfo[]
  readonly favorites: readonly string[]
  readonly modelError?: string
  readonly loading: boolean
  readonly busy: boolean
  readonly saving: boolean
  readonly canSave: boolean
  readonly confirmingClear: boolean
  readonly clearError: string
  readonly onRefresh?: () => void
  readonly onSelectModel: (ref: string) => void
  readonly onSelectVariant: (variant: string | undefined) => void
  readonly onBack: () => void
  readonly onSave: () => void
  readonly onRequestClear: () => void
  readonly onCancelClear: () => void
  readonly onConfirmClear: () => void
  readonly onToggleFavorite: (ref: string) => void
}

export function TeamModelEditor(props: TeamModelEditorProps) {
  const ui = usePlugin().ui
  const [query, setQuery] = createSignal("")
  const [filter, setFilter] = createSignal<ModelFilter>({ kind: "all" })
  let listRef: HTMLElement | undefined
  let pendingScroll: number | undefined

  const current = createMemo(() => currentModelOf(props.agent))
  const currentModel = createMemo(() => {
    const base = current().base
    return base === undefined ? undefined : resolveModel(props.models, base)
  })
  const selectedModel = createMemo(() =>
    props.draft.baseRef === "" ? undefined : resolveModel(props.models, props.draft.baseRef),
  )
  const variants = createMemo(() => variantsFor(selectedModel()))
  const dirty = createMemo(() => draftDirty(props.draft, props.agent))
  const needsVariantChoice = createMemo(() =>
    draftNeedsVariantChoice(props.draft, props.agent, props.models, props.modelError),
  )
  const variantRemoved = createMemo(() =>
    currentVariantRemoved(props.agent, props.models, props.modelError),
  )
  const currentModelMissing = createMemo(
    () => current().base !== undefined && currentModel() === undefined && props.modelError === undefined,
  )

  const groups = createMemo(() =>
    modelGroups(props.models, props.providers, query(), props.favorites, current().base),
  )
  const visibleGroups = createMemo(() => filterModelGroups(groups(), filter()))
  const visibleCount = createMemo(() =>
    visibleGroups().reduce((total, group) => total + group.models.length, 0),
  )
  const filters = createMemo(() => [
    { value: "", label: "全部" },
    { value: "__favorites__", label: "收藏" },
    ...providerFilterOptions(props.models, props.providers),
  ])

  // 换 Agent 时清空搜索与筛选；服务端基线变化由上层重置草稿，这里不碰草稿。
  createEffect(
    on(
      () => props.agent.id,
      () => {
        setQuery("")
        setFilter({ kind: "all" })
      },
      { defer: true },
    ),
  )

  createEffect(
    on(
      () => props.favorites,
      () => {
        if (pendingScroll !== undefined && listRef !== undefined) {
          listRef.scrollTop = pendingScroll
        }
        pendingScroll = undefined
      },
      { defer: true },
    ),
  )

  const statusText = () => {
    if (!props.agent.known) return "当前 Agent 不可用，只能清除覆盖"
    if (props.modelError !== undefined) return "模型目录不可用，无法保存"
    if (needsVariantChoice()) return "当前 Variant 不可用，请明确选择"
    if (props.draft.baseRef === "") return "请明确选择一个模型后再保存"
    if (dirty()) return "待保存更改"
    if (currentModelMissing()) return "当前模型不在目录"
    return "与当前配置一致"
  }

  const effectiveText = () => props.agent.modelLabel

  const candidateMeta = () => {
    const model = selectedModel()
    if (model === undefined) return "上下文与价格：未提供"
    const context = formatContextWindow(model.limit?.context ?? 0)
    const price = formatModelPrice(model)
    return `上下文 ${context}${price === undefined ? "" : ` · ${price}`}`
  }

  const candidateName = () => {
    const model = selectedModel()
    if (model !== undefined) return model.name || model.id
    return props.draft.baseRef === "" ? "请选择模型" : props.draft.baseRef
  }

  const candidateId = () => {
    const model = selectedModel()
    if (model !== undefined) return modelRefOf(model)
    return props.draft.baseRef === "" ? "—" : `${props.draft.baseRef}（目录不可用）`
  }

  function toggleFavorite(ref: string): void {
    if (props.busy || props.confirmingClear) return
    pendingScroll = listRef?.scrollTop
    props.onToggleFavorite(ref)
  }

  const disabled = () => props.busy || props.confirmingClear

  return (
    <div class="team-editor" aria-busy={props.loading || props.busy}>
      <div class="team-editor__head">
        <ui.Button
          size="small"
          variant="ghost"
          class="team-editor__back"
          onClick={props.onBack}
          disabled={props.busy}
        >
          ←<span class="team-sr-only">返回</span>
        </ui.Button>
        <h3 class="team-editor__title" title={props.agent.name}>
          {props.agent.name} / 模型配置
        </h3>
      </div>

      <Show when={!props.agent.known}>
        <p class="team-tone--warning" role="status">
          该 Agent 已不在团队视图中，只能清除旧覆盖；模型目录不可用时也仍然可以清除。
        </p>
      </Show>

      <Show when={currentModelMissing()}>
        <p class="team-tone--warning" role="status">
          当前生效模型不在目录中；详情保留实际引用，不会自动换成别的模型。请选择模型后保存，或清除团队覆盖。
        </p>
      </Show>

      <Show when={variantRemoved()}>
        <p class="team-tone--warning" role="status">
          当前生效 Variant「{current().variant}」已从模型目录移除；详情保留实际引用，不会静默改为默认。
        </p>
      </Show>

      <div
        class="team-candidate"
        aria-label="模型配置候选"
      >
        <div class="team-candidate__body" classList={{ "team-candidate__body--inert": props.confirmingClear }}>
          <div class="team-candidate__effective">
            <small class="team-note">当前生效</small>
            <span title={effectiveText()}>{effectiveText()}</span>
          </div>
          <small class="team-note">候选模型</small>
          <strong
            class="team-candidate__name"
            title={candidateName()}
          >
            {candidateName()}
          </strong>
          <span class="team-mono team-faint team-candidate__id" title={candidateId()}>
            {candidateId()}
          </span>
          <span class="team-note team-candidate__meta" title={candidateMeta()}>
            {candidateMeta()}
          </span>
          <div class="team-candidate__variantline">
            <span class="team-note">Variant</span>
            <div class="team-candidate__variants">
              <Show
                when={selectedModel() !== undefined}
                fallback={<span class="team-note">请先选择模型</span>}
              >
                <Show
                  when={variants().length > 0}
                  fallback={<span class="team-note">此模型没有可用的 Variant</span>}
                >
                  <button
                    type="button"
                    class="team-variant"
                    aria-pressed={props.draft.variant === undefined}
                    onClick={() => props.onSelectVariant(undefined)}
                    disabled={disabled()}
                  >
                    默认
                  </button>
                  <For each={variants()}>
                    {(id) => (
                      <button
                        type="button"
                        class="team-variant"
                        aria-pressed={props.draft.variant === id}
                        onClick={() => props.onSelectVariant(id)}
                        disabled={disabled()}
                      >
                        {id}
                      </button>
                    )}
                  </For>
                </Show>
              </Show>
            </div>
          </div>
          <div class="team-candidate__status">
            <span class={dirty() ? toneClass("warning") : "team-note"}>{statusText()}</span>
            <div class="team-candidate__actions">
              <Show when={props.agent.canRestore}>
                <ui.Button
                  size="small"
                  variant="ghost-muted"
                  onClick={props.onRequestClear}
                  disabled={disabled()}
                >
                  清除团队覆盖
                </ui.Button>
              </Show>
              <ui.Button
                size="small"
                variant="neutral"
                onClick={props.onBack}
                disabled={props.busy}
              >
                取消
              </ui.Button>
              <ui.Button
                size="small"
                variant="contrast"
                onClick={props.onSave}
                disabled={disabled() || !props.canSave}
                busy={props.saving}
              >
                保存模型
              </ui.Button>
            </div>
          </div>
        </div>

        <Show when={props.confirmingClear}>
          <div class="team-candidate__confirm" role="alertdialog" aria-label="确认清除团队覆盖">
            <p>{restoreMessage(props.agent)}</p>
            <Show when={props.clearError}>
              {(message) => (
                <p class="team-tone--error" role="alert">
                  {message()}
                </p>
              )}
            </Show>
            <div class="team-actions">
              <ui.Button
                variant="danger"
                size="small"
                onClick={props.onConfirmClear}
                disabled={props.busy}
                busy={props.busy}
              >
                确认清除
              </ui.Button>
              <ui.Button
                variant="neutral"
                size="small"
                onClick={props.onCancelClear}
                disabled={props.busy}
              >
                取消
              </ui.Button>
            </div>
          </div>
        </Show>
      </div>

      <Show when={props.modelError}>
        {(error) => (
          <Banner tone="warning" title="模型目录不可用">
            <p>{error()}</p>
            <p>模型名称回退为原始引用；无法保存新模型，但仍然可以清除团队覆盖。</p>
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

      <Show when={props.models.length === 0 && props.modelError === undefined}>
        <Banner tone="warning" title="没有可用模型">
          <p>模型目录为空，无法选择模型；仍然可以清除团队覆盖。</p>
          <Show
            when={props.onRefresh}
            fallback={<p>连接或宿主状态变化后会自动重新读取。</p>}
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
      </Show>

      <div class="team-editor__filter">
        <SearchBox
          value={query()}
          label="搜索模型"
          placeholder="模型 / Provider / ID…"
          disabled={disabled()}
          autofocus
          onInput={setQuery}
        />
        <ui.Select
          class="team-editor__provider"
          label="Provider"
          value={modelFilterValue(filter())}
          options={filters()}
          onChange={(value) => setFilter(modelFilterFromValue(value))}
          disabled={disabled()}
        />
      </div>

      <section class="team-models" aria-label="模型列表" ref={(el) => (listRef = el)}>
        <Show
          when={visibleGroups().length > 0}
          fallback={
            <p class="team-empty" role="status">
              {query().trim() === ""
                ? filter().kind === "favorites"
                  ? "还没有收藏的模型。"
                  : "模型目录为空，无法选择模型。"
                : "没有匹配的模型。"}
            </p>
          }
        >
          <For each={visibleGroups()}>
            {(group) => (
              <section
                class="team-group"
                aria-label={group.favoriteGroup === true ? "FAVORITES" : group.providerName}
              >
                <h3
                  class={`team-group__head${group.favoriteGroup === true ? " team-group__head--favorite" : ""}`}
                >
                  <span>
                    {group.favoriteGroup === true ? "FAVORITES" : group.providerName.toUpperCase()}
                  </span>
                  <span>{group.models.length}</span>
                </h3>
                <ul class="team-group__list">
                  <For each={group.models}>
                    {(model) => {
                      const ref = modelRefOf(model)
                      const isCurrent = () => ref === current().base
                      const chosen = () => ref === props.draft.baseRef
                      const favorite = () => props.favorites.includes(ref)
                      return (
                        <li>
                          <div class={`team-model-row${chosen() ? " team-model-row--chosen" : ""}`}>
                            <button
                              type="button"
                              class="team-model-row__select"
                              aria-pressed={chosen()}
                              onClick={() => props.onSelectModel(ref)}
                              disabled={disabled()}
                              title={model.name || model.id}
                            >
                              <span class="team-model-row__name">
                                {model.name || model.id}
                              </span>
                              <Show when={group.favoriteGroup === true}>
                                <span class="team-model-row__provider">
                                  {providerLabel(props.providers, model.providerID)}
                                </span>
                              </Show>
                              <Show when={isCurrent()}>
                                <span class="team-tag team-tag--accent">当前</span>
                              </Show>
                              <Show when={chosen() && dirty() && !isCurrent()}>
                                <span class="team-tag team-tag--warning">待保存</span>
                              </Show>
                            </button>
                            <button
                              type="button"
                              class={`team-fav${favorite() ? " team-fav--on" : ""}`}
                              aria-pressed={favorite()}
                              aria-label={favorite() ? "取消收藏" : "添加收藏"}
                              title={favorite() ? "取消收藏" : "添加收藏"}
                              onClick={() => toggleFavorite(ref)}
                              disabled={disabled()}
                            >
                              {favorite() ? "★" : "☆"}
                            </button>
                          </div>
                        </li>
                      )
                    }}
                  </For>
                </ul>
              </section>
            )}
          </For>
        </Show>
      </section>

      <div class="team-editor__status" role="status">
        <Show
          when={props.loading}
          fallback={`${visibleCount()} / ${props.models.length} 个模型`}
        >
          <ui.Loader size="small" /> 正在刷新…
        </Show>
      </div>
    </div>
  )
}
