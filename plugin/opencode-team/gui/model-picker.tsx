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
  type BatchModelDraft,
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
  readonly favoritesSnapshot: readonly string[]
  readonly query: string
  readonly filter: ModelFilter
  readonly onQuery: (value: string) => void
  readonly onFilter: (filter: ModelFilter) => void
  readonly onRefreshFavorites: (announce?: boolean) => void
  readonly modelError?: string
  readonly loading: boolean
  readonly busy: boolean
  readonly saving: boolean
  readonly canSave: boolean
  readonly confirmingClear: boolean
  readonly onRefresh?: () => void
  readonly onSelectModel: (ref: string) => void
  readonly onSelectVariant: (variant: string | undefined) => void
  readonly onBack: () => void
  readonly onSave: () => void
  readonly onRequestClear: () => void
  readonly onCancelClear: () => void
  readonly onConfirmClear: () => void
  readonly onToggleFavorite: (ref: string, favorite: boolean) => Promise<boolean>
}

export function TeamModelEditor(props: TeamModelEditorProps) {
  const ui = usePlugin().ui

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

      <ModelBrowser
        scopeID={props.agent.id}
        models={props.models}
        providers={props.providers}
        favorites={props.favorites}
        favoritesSnapshot={props.favoritesSnapshot}
        query={props.query}
        filter={props.filter}
        {...(current().base === undefined ? {} : { current: current().base })}
        chosenRef={props.draft.baseRef}
        dirty={dirty()}
        {...(props.modelError === undefined ? {} : { modelError: props.modelError })}
        loading={props.loading}
        busy={props.busy}
        disabled={disabled()}
        onQuery={props.onQuery}
        onFilter={props.onFilter}
        onRefreshFavorites={props.onRefreshFavorites}
        {...(props.onRefresh === undefined ? {} : { onRefresh: props.onRefresh })}
        onChoose={props.onSelectModel}
        onToggleFavorite={props.onToggleFavorite}
      />
    </div>
  )
}

interface ModelBrowserProps {
  /** 视图作用域：Agent ID 或批量流程标识；变化时丢弃未确认的收藏状态。 */
  readonly scopeID: string
  readonly batch?: boolean
  readonly models: readonly ModelInfo[]
  readonly providers: readonly ProviderInfo[]
  readonly favorites: readonly string[]
  readonly favoritesSnapshot: readonly string[]
  readonly query: string
  readonly filter: ModelFilter
  readonly current?: string
  readonly chosenRef: string
  readonly dirty?: boolean
  readonly modelError?: string
  readonly loading: boolean
  readonly busy: boolean
  readonly disabled: boolean
  readonly onQuery: (value: string) => void
  readonly onFilter: (filter: ModelFilter) => void
  readonly onRefreshFavorites: (announce?: boolean) => void
  readonly onRefresh?: () => void
  readonly onChoose: (ref: string) => void
  readonly onToggleFavorite: (ref: string, favorite: boolean) => Promise<boolean>
}

function ModelBrowser(props: ModelBrowserProps) {
  const ui = usePlugin().ui
  // 收藏是浏览中的标记，不能让正在看的列表重排：除“收藏”筛选外都用进入视图时的收藏快照。
  const [optimistic, setOptimistic] = createSignal<ReadonlyMap<string, boolean>>(new Map())
  const isFavorite = (ref: string) => optimistic().get(ref) ?? props.favorites.includes(ref)
  const favoritesChanged = createMemo(() => {
    const live = new Set(props.favorites)
    const snapshot = new Set(props.favoritesSnapshot)
    if (live.size !== snapshot.size) return true
    for (const ref of live) if (!snapshot.has(ref)) return true
    return false
  })
  const groupedFavorites = () => {
    // 只有“收藏”筛选需要即时反映收藏变化；其余状态（含无搜索）都用打开视图时的快照。
    if (props.filter.kind !== "favorites") return props.favoritesSnapshot
    const map = optimistic()
    if (map.size === 0) return props.favorites
    const next = new Set(props.favorites)
    for (const [ref, value] of map) {
      if (value) next.add(ref)
      else next.delete(ref)
    }
    return [...next]
  }
  let listRef: HTMLElement | undefined
  let pendingScroll: number | undefined

  const groups = createMemo(() =>
    modelGroups(props.models, props.providers, props.query, groupedFavorites(), props.current),
  )
  const visibleGroups = createMemo(() => filterModelGroups(groups(), props.filter))
  // 收藏组只渲染仍然收藏的行：取消收藏后该行立即消失，其余行与顺序保持不变。
  const renderGroups = createMemo(() => {
    const groups = visibleGroups()
      .map((group) =>
        group.favoriteGroup === true
          ? { ...group, models: group.models.filter((model) => isFavorite(modelRefOf(model))) }
          : group,
      )
      .filter((group) => group.models.length > 0)

    // 快照里收藏、但已经取消的模型回到原 Provider 组，避免它在列表里凭空消失。
    const restored = new Map<string, ModelInfo[]>()
    for (const group of visibleGroups()) {
      if (group.favoriteGroup !== true) continue
      for (const model of group.models) {
        if (isFavorite(modelRefOf(model))) continue
        const list = restored.get(model.providerID) ?? []
        list.push(model)
        restored.set(model.providerID, list)
      }
    }
    for (const [providerID, models] of restored) {
      const index = groups.findIndex((group) => group.providerID === providerID)
      if (index >= 0) {
        groups[index] = { ...groups[index], models: [...groups[index].models, ...models] }
      } else {
        groups.push({
          providerID,
          providerName: providerLabel(props.providers, providerID),
          models,
        })
      }
    }
    return groups
  })
  const visibleCount = createMemo(() =>
    renderGroups().reduce((total, group) => total + group.models.length, 0),
  )
  const filters = createMemo(() => [
    { value: modelFilterValue({ kind: "all" }), label: "全部" },
    { value: "__favorites__", label: "收藏" },
    ...providerFilterOptions(props.models, props.providers),
  ])

  // 换 Agent 或批量流程时丢弃未确认的乐观覆盖；搜索与筛选由面板层在打开时重置。
  createEffect(
    on(
      () => props.scopeID,
      () => setOptimistic(new Map()),
      { defer: true },
    ),
  )

  // 切换筛选时丢弃未确认的乐观覆盖；收藏快照不随筛选刷新。
  createEffect(
    on(
      () => modelFilterValue(props.filter),
      () => setOptimistic(new Map()),
      { defer: true },
    ),
  )

  // 清空搜索等于回到完整列表：此时才刷新收藏分组，打字过程中不重排。
  createEffect(
    on(
      () => props.query.trim() === "",
      (empty, previous) => {
        if (empty && previous === false) props.onRefreshFavorites()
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

  createEffect(
    on(
      () => props.favoritesSnapshot,
      () => {
        if (pendingScroll !== undefined && listRef !== undefined) {
          listRef.scrollTop = pendingScroll
        }
        pendingScroll = undefined
      },
      { defer: true },
    ),
  )

  async function toggleFavorite(ref: string): Promise<void> {
    if (props.busy || props.disabled) return
    const next = !isFavorite(ref)
    pendingScroll = listRef?.scrollTop
    setOptimistic((map) => new Map(map).set(ref, next))
    await props.onToggleFavorite(ref, next)
    setOptimistic((map) => {
      const copy = new Map(map)
      copy.delete(ref)
      return copy
    })
  }

  return (
    <>
      <Show when={props.modelError}>
        {(error) => (
          <Banner tone="warning" title="模型目录不可用">
            <p>{error()}</p>
            <p>{props.batch
              ? "无法选择模型并批量应用，请重新读取模型目录。"
              : "模型名称回退为原始引用；无法保存新模型，但仍然可以清除团队覆盖。"}</p>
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
          <p>{props.batch
            ? "模型目录为空，无法批量应用，请重新读取模型目录。"
            : "模型目录为空，无法选择模型；仍然可以清除团队覆盖。"}</p>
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
          value={props.query}
          label="搜索模型"
          placeholder="模型 / Provider / ID…"
          disabled={props.disabled}
          autofocus
          onInput={props.onQuery}
        />
        <ui.Select
          class="team-editor__provider"
          label="Provider"
          value={modelFilterValue(props.filter)}
          options={filters()}
          onChange={(value) => {
            // 宿主可能在父组件刷新时重放同值；同值不重置快照，避免收藏后列表被“刷新”。
            if (value === modelFilterValue(props.filter)) return
            props.onFilter(modelFilterFromValue(value))
          }}
          disabled={props.disabled}
        />
        <ui.Button
          size="small"
          variant="ghost"
          class="team-editor__refresh"
          onClick={() => {
            pendingScroll = listRef?.scrollTop
            props.onRefreshFavorites(true)
          }}
          disabled={props.disabled}
        >
          <span
            classList={{ "team-tone--accent": favoritesChanged() }}
            title={favoritesChanged() ? "有新收藏，刷新分组" : "刷新收藏分组"}
            aria-hidden="true"
          >
            ↻
          </span>
          <span class="team-sr-only">刷新收藏分组</span>
        </ui.Button>
      </div>

      <section class="team-models" aria-label="模型列表" ref={(el) => (listRef = el)}>
        <Show
          when={renderGroups().length > 0}
          fallback={
            <p class="team-empty" role="status">
              {props.query.trim() === ""
                ? props.filter.kind === "favorites"
                  ? "还没有收藏的模型。"
                  : "模型目录为空，无法选择模型。"
                : "没有匹配的模型。"}
            </p>
          }
        >
          <For each={renderGroups()}>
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
                      const isCurrent = () => props.current !== undefined && ref === props.current
                      const chosen = () => ref === props.chosenRef
                      const favorite = () => isFavorite(ref)
                      return (
                        <li>
                          <div class={`team-model-row${chosen() ? " team-model-row--chosen" : ""}`}>
                            <button
                              type="button"
                              class="team-model-row__select"
                              aria-pressed={chosen()}
                              onClick={() => props.onChoose(ref)}
                              disabled={props.disabled}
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
                              <Show when={chosen() && props.dirty === true && !isCurrent()}>
                                <span class="team-tag team-tag--warning">待保存</span>
                              </Show>
                            </button>
                            <button
                              type="button"
                              class={`team-fav${favorite() ? " team-fav--on" : ""}`}
                              aria-pressed={favorite()}
                              aria-label={favorite() ? "取消收藏" : "添加收藏"}
                              title={favorite() ? "取消收藏" : "添加收藏"}
                              onClick={() => void toggleFavorite(ref)}
                              disabled={props.disabled}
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
          fallback={<span>{visibleCount()} / {props.models.length} 个模型</span>}
        >
          <ui.Loader size="small" /> 正在刷新…
        </Show>
      </div>
    </>
  )
}

export interface BatchModelPickerProps {
  readonly draft: BatchModelDraft
  readonly models: readonly ModelInfo[]
  readonly providers: readonly ProviderInfo[]
  readonly favorites: readonly string[]
  readonly favoritesSnapshot: readonly string[]
  readonly query: string
  readonly filter: ModelFilter
  readonly onQuery: (value: string) => void
  readonly onFilter: (filter: ModelFilter) => void
  readonly onRefreshFavorites: (announce?: boolean) => void
  readonly modelError?: string
  readonly loading: boolean
  readonly busy: boolean
  readonly canContinue: boolean
  readonly onRefresh?: () => void
  readonly onSelectModel: (ref: string) => void
  readonly onSelectVariant: (variant: string | undefined) => void
  readonly onCancel: () => void
  readonly onNext: () => void
  readonly onToggleFavorite: (ref: string, favorite: boolean) => Promise<boolean>
}

export function BatchModelPicker(props: BatchModelPickerProps) {
  const ui = usePlugin().ui
  const selectedModel = createMemo(() =>
    props.draft.baseRef === "" ? undefined : resolveModel(props.models, props.draft.baseRef),
  )
  const variants = createMemo(() => variantsFor(selectedModel()))
  const variantInvalid = createMemo(() => {
    const variant = props.draft.variant
    return (
      variant !== undefined &&
      selectedModel() !== undefined &&
      !variants().includes(variant)
    )
  })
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
  const statusText = () => {
    if (props.modelError !== undefined) return "模型目录不可用，无法继续"
    if (props.draft.baseRef === "") return "请选择模型"
    if (selectedModel() === undefined) return "所选模型已不在目录中，请重新选择"
    if (variantInvalid()) return "所选 Variant 已不在目录中，请重新选择"
    return "下一步选择要应用此模型的子代理"
  }
  const nextDisabled = () => props.busy || !props.canContinue

  return (
    <div class="team-editor" aria-busy={props.loading || props.busy}>
      <div class="team-editor__head">
        <ui.Button
          size="small"
          variant="ghost"
          class="team-editor__back"
          onClick={props.onCancel}
          disabled={props.busy}
        >
          ←<span class="team-sr-only">取消批量修改</span>
        </ui.Button>
        <h3 class="team-editor__title">批量修改模型 / 选择模型</h3>
      </div>

      <p class="team-note">先确定一次模型和 Variant，再选择要应用的目标子代理。</p>

      <div class="team-candidate" aria-label="批量模型候选">
        <div class="team-candidate__body">
          <div class="team-candidate__effective">
            <small class="team-note">批量应用</small>
            <span>选中目标后统一写入团队覆盖</span>
          </div>
          <small class="team-note">候选模型</small>
          <strong class="team-candidate__name" title={candidateName()}>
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
                    disabled={props.busy}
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
                        disabled={props.busy}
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
            <span class={variantInvalid() ? toneClass("warning") : "team-note"}>{statusText()}</span>
            <div class="team-candidate__actions">
              <ui.Button
                size="small"
                variant="neutral"
                onClick={props.onCancel}
                disabled={props.busy}
              >
                取消
              </ui.Button>
              <ui.Button
                size="small"
                variant="contrast"
                onClick={props.onNext}
                disabled={nextDisabled()}
              >
                下一步：选择 Agent
              </ui.Button>
            </div>
          </div>
        </div>
      </div>

      <ModelBrowser
        scopeID="batch"
        batch
        models={props.models}
        providers={props.providers}
        favorites={props.favorites}
        favoritesSnapshot={props.favoritesSnapshot}
        query={props.query}
        filter={props.filter}
        chosenRef={props.draft.baseRef}
        {...(props.modelError === undefined ? {} : { modelError: props.modelError })}
        loading={props.loading}
        busy={props.busy}
        disabled={props.busy}
        onQuery={props.onQuery}
        onFilter={props.onFilter}
        onRefreshFavorites={props.onRefreshFavorites}
        {...(props.onRefresh === undefined ? {} : { onRefresh: props.onRefresh })}
        onChoose={props.onSelectModel}
        onToggleFavorite={props.onToggleFavorite}
      />
    </div>
  )
}
